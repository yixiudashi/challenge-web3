import { useState, useMemo, useEffect } from 'react';
import {
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useConnection,
} from 'wagmi';
import { parseEther, formatEther, isAddress, decodeErrorResult, BaseError } from 'viem';
import { MNFTABI, MNFTMarketABI, TokenABI } from '../constants/abi';
import { MNFTAddress, MNFTMarketAddress, TokenAddress } from '../constants/addresses';

type ListingStruct = readonly [string, bigint, boolean, bigint, string];

/** 从合约 revert 中解析出友好提示（购买/上架/下架等） */
function getContractFriendlyError(error: unknown, context: 'buy' | 'list' | 'cancel' | 'approve'): string {
  if (!error) return '';

  const msg =
    error instanceof BaseError ? (error.shortMessage || error.message || '') : error instanceof Error ? error.message : String(error);
  const msgLower = msg.toLowerCase();

  if (msgLower.includes('user rejected') || msgLower.includes('user denied') || msgLower.includes('user cancelled')) {
    return '您已取消签名';
  }

  // 提取 revert data：优先从 cause.data，否则从文案里解析 custom error 0xSelector: data...
  let errorData: `0x${string}` | null = null;
  if (error && typeof error === 'object' && 'cause' in error) {
    const cause = (error as { cause?: { data?: `0x${string}` } }).cause;
    if (cause?.data && typeof cause.data === 'string' && cause.data.startsWith('0x')) errorData = cause.data;
  }
  if (!errorData) {
    const m = msg.match(/custom error (0x[a-fA-F0-9]{8}):\s*([a-fA-F0-9\s]*)/i);
    errorData = m ? (`0x${m[1].slice(2)}${m[2].replace(/\s/g, '')}` as `0x${string}`) : null;
  }

  if (errorData) {
    const selector = errorData.slice(0, 10).toLowerCase();
    // 常见购买失败：Token 授权不足或余额不足（部分环境/合约会返回 2 参数的 error）
    // if (selector === '0x177e802f') {
    //   return 'Token 授权或余额不足，请先点击「授权 Token 给市场」并确保余额足够';
    // }

    try {
      const withToken = decodeErrorResult({ abi: MNFTABI, data: errorData });
      console.log('withToken', withToken);
      if (withToken.errorName === 'ERC20InsufficientAllowance' && withToken.args) {
        const [, allowance, needed] = withToken.args as [string, bigint, bigint];
        return `授权不足：当前授权 ${formatEther(allowance)}，需要 ${formatEther(needed)}。请先点击「授权 Token 给市场」`;
      }
      if (withToken.errorName === 'ERC20InsufficientBalance' && withToken.args) {
        const [, balance, needed] = withToken.args as [string, bigint, bigint];
        return `余额不足：当前 ${formatEther(balance)}，需要 ${formatEther(needed)}`;
      }
      if (withToken.errorName?.includes('InsufficientAllowance')) return '授权不足，请先点击「授权 Token 给市场」';
      if (withToken.errorName?.includes('InsufficientBalance')) return 'Token 余额不足';
    } catch {
      // ignore
      return JSON.stringify(errorData);
    }

    try {
      const withMarket = decodeErrorResult({ abi: MNFTMarketABI, data: errorData });
      if (withMarket.errorName === 'MNFTMarket__ListingIsNotActive') return '该上架已失效或已被购买';
      if (withMarket.errorName === 'MNFTMarket__InsufficientBalance') return 'Token 余额不足，请先授权并确保余额足够';
      if (withMarket.errorName === 'MNFTMarket__NotTheSeller') return '只有卖家可以下架';
      if (withMarket.errorName === 'SafeERC20FailedOperation') return 'Token 扣款失败，请检查授权与余额';
    } catch {
      // ignore
    }
  }

  if (context === 'buy') return '购买失败：请先授权 Token 给市场并确保余额足够，或确认该上架仍有效';
  if (context === 'list') return '上架失败，请检查是否已授权市场转移该 NFT';
  if (context === 'cancel') return '下架失败，请确认您是卖家且上架仍有效';
  return msg.length > 120 ? `${msg.slice(0, 120)}...` : msg;
}

export const NFTMarket = () => {
  const { address } = useConnection();
  const [listNftAddress, setListNftAddress] = useState(MNFTAddress);
  const [listTokenId, setListTokenId] = useState('');
  const [listPrice, setListPrice] = useState('');
  const [cancelListingId, setCancelListingId] = useState('');
  const [buyListingId, setBuyListingId] = useState('');

  // --- 上架 ---
  const { mutate: approveNftMutate, data: approveNftHash, isPending: isApproveNftPending, error: approveNftError } = useWriteContract();
  const { isSuccess: isApproveNftSuccess, error: approveNftReceiptError } = useWaitForTransactionReceipt({ hash: approveNftHash });

  const { mutate: listMutate, data: listHash, isPending: isListPending, error: listError } = useWriteContract();
  const { isSuccess: isListSuccess, error: listReceiptError } = useWaitForTransactionReceipt({ hash: listHash });

  // --- 下架 ---
  const { mutate: cancelMutate, data: cancelHash, isPending: isCancelPending, error: cancelError } = useWriteContract();
  const { isSuccess: isCancelSuccess, error: cancelReceiptError } = useWaitForTransactionReceipt({ hash: cancelHash });

  // --- 购买（需先授权 Token 给市场）---
  const { mutate: approveTokenMutate, data: approveTokenHash, isPending: isApproveTokenPending, error: approveTokenError } = useWriteContract();
  const { isSuccess: isApproveTokenSuccess, error: approveTokenReceiptError } = useWaitForTransactionReceipt({ hash: approveTokenHash });

  const { mutate: buyMutate, data: buyHash, isPending: isBuyPending, error: buyError } = useWriteContract();
  const { isSuccess: isBuySuccess, error: buyReceiptError } = useWaitForTransactionReceipt({ hash: buyHash });

  // --- 市场列表 ---
  const { data: latestListingId } = useReadContract({
    abi: MNFTMarketABI,
    address: MNFTMarketAddress,
    functionName: 'latestListingId',
  });

  const listingIds = useMemo(() => {
    if (latestListingId === undefined || latestListingId === BigInt(0)) return [];
    const n = Number(latestListingId);
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [latestListingId]);

  const { data: listingsResult, refetch: refetchListings } = useReadContracts({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    contracts: listingIds.map((id) => ({
      address: MNFTMarketAddress,
      abi: MNFTMarketABI,
      functionName: 'listings',
      args: [BigInt(id)],
    })) as any,
    query: { enabled: listingIds.length > 0 },
  });

  const listings = useMemo(() => {
    if (!listingsResult || !Array.isArray(listingsResult)) return [];
    return listingIds.map((id, i) => {
      const r = listingsResult[i];
      if (!r?.result) return null;
      const [seller, price, isActive, tokenId, nftContractAddress] = r.result as ListingStruct;
      return { id, seller, price, isActive, tokenId, nftContractAddress };
    }).filter((x): x is NonNullable<typeof x> => x !== null);
  }, [listingsResult, listingIds]);

  const activeListings = listings.filter((l) => l.isActive);

  useEffect(() => {
    if (isListSuccess || isCancelSuccess || isBuySuccess) refetchListings();
  }, [isListSuccess, isCancelSuccess, isBuySuccess, refetchListings]);

  const handleApproveNft = () => {
    if (!listNftAddress || !isAddress(listNftAddress) || !listTokenId || !/^\d+$/.test(listTokenId)) return;
    approveNftMutate({
      abi: MNFTABI,
      address: listNftAddress as `0x${string}`,
      functionName: 'approve',
      args: [MNFTMarketAddress, BigInt(listTokenId)],
    });
  };

  const handleList = () => {
    if (!listNftAddress || !isAddress(listNftAddress) || !listTokenId || !listPrice || !/^\d+$/.test(listTokenId)) return;
    const priceNum = parseFloat(listPrice);
    if (isNaN(priceNum) || priceNum <= 0) return;
    listMutate({
      abi: MNFTMarketABI,
      address: MNFTMarketAddress,
      functionName: 'list',
      args: [listNftAddress as `0x${string}`, BigInt(listTokenId), parseEther(listPrice)],
    });
  };

  const handleCancel = () => {
    if (!cancelListingId || !/^\d+$/.test(cancelListingId)) return;
    cancelMutate({
      abi: MNFTMarketABI,
      address: MNFTMarketAddress,
      functionName: 'cancelListing',
      args: [BigInt(cancelListingId)],
    });
  };

  const handleApproveTokenForBuy = () => {
    approveTokenMutate({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'approve',
      args: [MNFTMarketAddress, parseEther('1000000000')],
    });
  };

  const handleBuy = () => {
    if (!buyListingId || !/^\d+$/.test(buyListingId)) return;
    buyMutate({
      abi: MNFTMarketABI,
      address: MNFTMarketAddress,
      functionName: 'buyNFT',
      args: [BigInt(buyListingId)],
    });
  };

  const canApproveNft = listNftAddress !== '' && isAddress(listNftAddress) && listTokenId !== '' && /^\d+$/.test(listTokenId) && !isApproveNftPending;
  const canList = listNftAddress !== '' && isAddress(listNftAddress) && listTokenId !== '' && listPrice !== '' && /^\d+$/.test(listTokenId) && parseFloat(listPrice) > 0 && !isListPending;
  const canCancel = cancelListingId !== '' && /^\d+$/.test(cancelListingId) && !isCancelPending;
  const canBuy = buyListingId !== '' && /^\d+$/.test(buyListingId) && !isBuyPending;

  return (
    <div className="w-full p-8 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl flex flex-col gap-10 md:p-6">
      <h2 className="text-xl font-bold">NFT Market</h2>

      {/* 上架 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-800">上架</h3>
        <p className="text-sm text-gray-600">将 NFT 上架到市场，价格以 Token 计价。上架前需先授权市场转移该 NFT。</p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">NFT 合约地址</label>
            <input
              type="text"
              value={listNftAddress}
              onChange={(e) => setListNftAddress(e.target.value)}
              placeholder="0x..."
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={listTokenId}
              onChange={(e) => setListTokenId(e.target.value)}
              placeholder="NFT Token ID"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
            />
            <input
              type="text"
              value={listPrice}
              onChange={(e) => setListPrice(e.target.value)}
              placeholder="价格（Token 数量）"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
            />
          </div>
        </div>
        {(approveNftError || approveNftReceiptError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {getContractFriendlyError(approveNftError || approveNftReceiptError, 'approve') || '授权失败'}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleApproveNft}
            disabled={!canApproveNft}
            className="px-6 py-3 bg-gray-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isApproveNftPending ? '处理中...' : isApproveNftSuccess ? '✅ 已授权' : '🔐 授权市场转移 NFT'}
          </button>
          {(listError || listReceiptError) && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600 flex-1">
              {getContractFriendlyError(listError || listReceiptError, 'list') || '上架失败'}
            </div>
          )}
          <button
            onClick={handleList}
            disabled={!canList}
            className="px-6 py-3 bg-gradient-to-r from-primary to-secondary text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isListPending ? '处理中...' : isListSuccess ? '✅ 上架成功' : '📤 上架'}
          </button>
        </div>
        {(listHash || approveNftHash) && <div className="text-xs font-mono text-gray-600 break-all">{listHash || approveNftHash}</div>}
      </section>

      {/* 下架 */}
      <section className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-base font-semibold text-gray-800">下架</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={cancelListingId}
            onChange={(e) => setCancelListingId(e.target.value)}
            placeholder="上架 ID"
            className="w-32 px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
          />
          {(cancelError || cancelReceiptError) && (
            <span className="text-sm text-red-600">{getContractFriendlyError(cancelError || cancelReceiptError, 'cancel')}</span>
          )}
          <button
            onClick={handleCancel}
            disabled={!canCancel}
            className="px-6 py-3 bg-amber-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isCancelPending ? '处理中...' : isCancelSuccess ? '✅ 已下架' : '📥 下架'}
          </button>
        </div>
      </section>

      {/* 列表展示 + 购买 */}
      <section className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-base font-semibold text-gray-800">在售列表</h3>
        <p className="text-sm text-gray-600">购买前请先「授权 Token 给市场」，再在下方输入上架 ID 并点击购买。</p>
        {(approveTokenError || approveTokenReceiptError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {getContractFriendlyError(approveTokenError || approveTokenReceiptError, 'approve')}
          </div>
        )}
        <button
          onClick={handleApproveTokenForBuy}
          disabled={isApproveTokenPending}
          className="px-6 py-2 bg-gray-500 text-white text-sm font-semibold rounded-xl disabled:opacity-50 hover:opacity-90"
        >
          {isApproveTokenPending ? '处理中...' : isApproveTokenSuccess ? '✅ 已授权 Token' : '🔐 授权 Token 给市场（用于购买）'}
        </button>

        {activeListings.length === 0 ? (
          <div className="p-6 rounded-xl bg-gray-50 border border-gray-200 text-center text-gray-500">暂无在售</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-200">
                  <th className="px-4 py-3 text-left font-semibold">上架 ID</th>
                  <th className="px-4 py-3 text-left font-semibold">NFT Token ID</th>
                  <th className="px-4 py-3 text-left font-semibold">卖家</th>
                  <th className="px-4 py-3 text-right font-semibold">价格 (Token)</th>
                </tr>
              </thead>
              <tbody>
                {activeListings.map((l) => (
                  <tr key={l.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono">{l.id}</td>
                    <td className="px-4 py-3 font-mono">{String(l.tokenId)}</td>
                    <td className="px-4 py-3 font-mono truncate max-w-[120px]" title={l.seller}>{l.seller}</td>
                    <td className="px-4 py-3 font-mono text-right">{formatEther(l.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <input
            type="text"
            value={buyListingId}
            onChange={(e) => setBuyListingId(e.target.value)}
            placeholder="上架 ID"
            className="w-32 px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
          />
          {(buyError || buyReceiptError) && (
            <span className="text-sm text-red-600">{getContractFriendlyError(buyError || buyReceiptError, 'buy')}</span>
          )}
          <button
            onClick={handleBuy}
            disabled={!canBuy}
            className="px-6 py-3 bg-green-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isBuyPending ? '处理中...' : isBuySuccess ? '✅ 购买成功' : '🛒 购买'}
          </button>
        </div>
        {(buyHash) && <div className="text-xs font-mono text-gray-600 break-all">{buyHash}</div>}
      </section>
    </div>
  );
};

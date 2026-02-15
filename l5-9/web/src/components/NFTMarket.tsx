import { useState, useMemo, useEffect } from 'react';
import {
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useConnection,
} from 'wagmi';
import { parseEther, formatEther, isAddress } from 'viem';
import { MNFTABI, MNFTMarketABI, TokenABI } from '../constants/abi';
import { MNFTAddress, MNFTMarketAddress, TokenAddress } from '../constants/addresses';
import { formatContractError } from '../utils/formatContractError';
import { ErrorMessage } from './ErrorMessage';

type ListingStruct = readonly [string, bigint, boolean, bigint, string];

export const NFTMarket = () => {
  const [listNftAddress, setListNftAddress] = useState(MNFTAddress);
  const [listTokenId, setListTokenId] = useState('');
  const [listPrice, setListPrice] = useState('');
  const [cancelListingId, setCancelListingId] = useState('');
  const [buyListingId, setBuyListingId] = useState('');

  const { mutate: approveNftMutate, data: approveNftHash, isPending: isApproveNftPending, error: approveNftError } = useWriteContract();
  const { isSuccess: isApproveNftSuccess, error: approveNftReceiptError } = useWaitForTransactionReceipt({ hash: approveNftHash });

  const { mutate: listMutate, data: listHash, isPending: isListPending, error: listError } = useWriteContract();
  const { isSuccess: isListSuccess, error: listReceiptError } = useWaitForTransactionReceipt({ hash: listHash });
  console.log('listHash', listHash);
  console.log('listError', listError);
  console.log('listReceiptError', listReceiptError);

  const { mutate: cancelMutate, data: cancelHash, isPending: isCancelPending, error: cancelError } = useWriteContract();
  const { isSuccess: isCancelSuccess, error: cancelReceiptError } = useWaitForTransactionReceipt({ hash: cancelHash });

  const { mutate: approveTokenMutate, data: approveTokenHash, isPending: isApproveTokenPending, error: approveTokenError } = useWriteContract();
  const { isSuccess: isApproveTokenSuccess, error: approveTokenReceiptError } = useWaitForTransactionReceipt({ hash: approveTokenHash });

  const { mutate: buyMutate, data: buyHash, isPending: isBuyPending, error: buyError } = useWriteContract();
  const { isSuccess: isBuySuccess, error: buyReceiptError } = useWaitForTransactionReceipt({ hash: buyHash });

  const { data: latestListingId } = useReadContract({
    abi: MNFTMarketABI,
    address: MNFTMarketAddress,
    functionName: 'latestListingId',
  });

  const listingIds = useMemo(() => {
    if (latestListingId === undefined || latestListingId === BigInt(0)) return [];
    return Array.from({ length: Number(latestListingId) }, (_, i) => i + 1);
  }, [latestListingId]);

  const { data: listingsResult, refetch: refetchListings } = useReadContracts({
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
    return listingIds
      .map((id, i) => {
        const r = listingsResult[i];
        if (!r?.result) return null;
        const [seller, price, isActive, tokenId, nftContractAddress] = r.result as ListingStruct;
        return { id, seller, price, isActive, tokenId, nftContractAddress };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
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
    <div className="card w-full bg-base-100 shadow-xl border border-base-300">
      <div className="card-body gap-5 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="avatar placeholder">
            <div className="bg-primary/20 text-primary rounded-xl w-10">
              <span className="text-xl">🏪</span>
            </div>
          </div>
          <h2 className="card-title text-lg">NFT Market</h2>
        </div>

        <section className="space-y-4">
          <h3 className="font-semibold text-base-content">上架</h3>
          <p className="text-sm text-base-content/70">将 NFT 上架到市场，价格以 Token 计价。上架前需先授权市场转移该 NFT。</p>
          <div className="space-y-3">
            <label className="label"><span className="label-text">NFT 合约地址</span></label>
            <input
              type="text"
              value={listNftAddress}
              onChange={(e) => setListNftAddress(e.target.value)}
              placeholder="0x..."
              className="input input-bordered input-primary w-full font-mono text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={listTokenId}
                onChange={(e) => setListTokenId(e.target.value)}
                placeholder="NFT Token ID"
                className="input input-bordered input-primary w-full font-mono text-sm"
              />
              <input
                type="text"
                value={listPrice}
                onChange={(e) => setListPrice(e.target.value)}
                placeholder="价格（Token 数量）"
                className="input input-bordered input-primary w-full font-mono text-sm"
              />
            </div>
          </div>
          {(approveNftError || approveNftReceiptError) && (
            <ErrorMessage>{formatContractError(approveNftError || approveNftReceiptError, { context: 'approve' })}</ErrorMessage>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={handleApproveNft} disabled={!canApproveNft} className="btn btn-neutral">
              {isApproveNftPending ? '处理中...' : isApproveNftSuccess ? '✅ 已授权' : '🔐 授权市场转移 NFT'}
            </button>
            <button onClick={handleList} disabled={!canList} className="btn btn-primary">
              {isListPending ? '处理中...' : isListSuccess ? '✅ 上架成功' : '📤 上架'}
            </button>
          </div>
          {(listError || listReceiptError) && (
            <ErrorMessage>{formatContractError(listError || listReceiptError, { context: 'list' })}</ErrorMessage>
          )}
          {(listHash || approveNftHash) && <p className="text-xs font-mono text-base-content/60 break-all">{listHash || approveNftHash}</p>}
        </section>

        <div className="divider" />

        <section className="space-y-4">
          <h3 className="font-semibold text-base-content">下架</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={cancelListingId}
              onChange={(e) => setCancelListingId(e.target.value)}
              placeholder="上架 ID"
              className="input input-bordered input-primary w-28 sm:w-32 font-mono text-sm"
            />
            <button onClick={handleCancel} disabled={!canCancel} className="btn btn-warning">
              {isCancelPending ? '处理中...' : isCancelSuccess ? '✅ 已下架' : '📥 下架'}
            </button>
          </div>
          {(cancelError || cancelReceiptError) && (
            <ErrorMessage>{formatContractError(cancelError || cancelReceiptError, { context: 'cancel' })}</ErrorMessage>
          )}
        </section>

        <div className="divider" />

        <section className="space-y-4">
          <h3 className="font-semibold text-base-content">在售列表</h3>
          <p className="text-sm text-base-content/70">购买前请先「授权 Token 给市场」，再在下方输入上架 ID 并点击购买。</p>
          {(approveTokenError || approveTokenReceiptError) && (
            <ErrorMessage>{formatContractError(approveTokenError || approveTokenReceiptError, { context: 'approve' })}</ErrorMessage>
          )}
          <button onClick={handleApproveTokenForBuy} disabled={isApproveTokenPending} className="btn btn-neutral btn-sm">
            {isApproveTokenPending ? '处理中...' : isApproveTokenSuccess ? '✅ 已授权 Token' : '🔐 授权 Token 给市场（用于购买）'}
          </button>

          {activeListings.length === 0 ? (
            <div className="bg-base-200 rounded-xl p-6 text-center text-base-content/60 text-sm border border-base-300">暂无在售</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-base-300">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>上架 ID</th>
                    <th>NFT Token ID</th>
                    <th>卖家</th>
                    <th className="text-right">价格 (Token)</th>
                  </tr>
                </thead>
                <tbody>
                  {activeListings.map((l) => (
                    <tr key={l.id}>
                      <td className="font-mono">{l.id}</td>
                      <td className="font-mono">{String(l.tokenId)}</td>
                      <td className="font-mono truncate max-w-[120px]" title={l.seller}>{l.seller}</td>
                      <td className="font-mono text-right">{formatEther(l.price)}</td>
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
              className="input input-bordered input-primary w-28 sm:w-32 font-mono text-sm"
            />
            <button onClick={handleBuy} disabled={!canBuy} className="btn btn-success">
              {isBuyPending ? '处理中...' : isBuySuccess ? '✅ 购买成功' : '🛒 购买'}
            </button>
          </div>
          {(buyError || buyReceiptError) && (
            <ErrorMessage>{formatContractError(buyError || buyReceiptError, { context: 'buy' })}</ErrorMessage>
          )}
          {buyHash && <p className="text-xs font-mono text-base-content/60 break-all">{buyHash}</p>}
        </section>
      </div>
    </div>
  );
};

import { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useConnection } from 'wagmi';
import { isAddress } from 'viem';
import { MNFTABI } from '../constants/abi';
import { MNFTAddress } from '../constants/addresses';

export const NFTOperation = () => {
  const { address } = useConnection();
  const [mintTo, setMintTo] = useState('');
  const [mintTokenId, setMintTokenId] = useState('');
  const [queryTokenId, setQueryTokenId] = useState('');

  const {
    data: ownerOfResult,
    isFetching: isOwnerFetching,
    isError: isOwnerError,
    refetch: refetchOwner,
  } = useReadContract({
    abi: MNFTABI,
    address: MNFTAddress,
    functionName: 'ownerOf',
    args: queryTokenId !== '' && /^\d+$/.test(queryTokenId) ? [BigInt(queryTokenId)] : undefined,
    query: { enabled: false },
  });

  const { mutate: mintMutate, data: mintHash, isPending: isMintPending, error: mintError } = useWriteContract();
  const { isSuccess: isMintSuccess, error: mintReceiptError } = useWaitForTransactionReceipt({ hash: mintHash });

  const handleMint = () => {
    if (!mintTo || !mintTokenId || !isAddress(mintTo)) return;
    const id = BigInt(mintTokenId);

    mintMutate({
      abi: MNFTABI,
      address: MNFTAddress,
      functionName: 'mint',
      args: [mintTo as `0x${string}`, id],
    });
  };

  const handleQueryOwner = () => {
    if (queryTokenId === '' || !/^\d+$/.test(queryTokenId)) return;
    refetchOwner();
  };

  const canMint = mintTo && mintTokenId && isAddress(mintTo) && /^\d+$/.test(mintTokenId) && !isMintPending;
  const canQuery = queryTokenId !== '' && /^\d+$/.test(queryTokenId);

  return (
    <div className="w-full p-8 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl flex flex-col gap-8 md:p-6">
      <h2 className="text-xl font-bold">NFT 操作</h2>

      {/* 铸造 NFT */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-gray-700">铸造 NFT</h3>
        <input
          type="text"
          value={mintTo}
          onChange={(e) => setMintTo(e.target.value)}
          placeholder="接收地址 0x..."
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
        />
        <input
          type="text"
          value={mintTokenId}
          onChange={(e) => setMintTokenId(e.target.value)}
          placeholder="Token ID（正整数）"
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
        />
        {(mintError || mintReceiptError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {(mintError || mintReceiptError)?.message || '铸造失败'}
          </div>
        )}
        <button
          onClick={handleMint}
          disabled={!canMint}
          className="w-full px-6 py-3 bg-gradient-to-r from-primary to-secondary text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          {isMintPending ? '处理中...' : isMintSuccess ? '✅ 铸造成功' : '🪙 铸造'}
        </button>
        {mintHash && <div className="text-xs font-mono text-gray-600 break-all">{mintHash}</div>}
      </div>

      {/* 查询 Owner */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-base font-semibold text-gray-700">查询 Token 归属</h3>
        <input
          type="text"
          value={queryTokenId}
          onChange={(e) => setQueryTokenId(e.target.value)}
          placeholder="输入 Token ID"
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
        />
        <button
          onClick={handleQueryOwner}
          disabled={!canQuery}
          className="w-full px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          🔍 查询 Owner
        </button>
        {ownerOfResult !== undefined && ownerOfResult !== null && (
          <div className="p-4 rounded-xl bg-gray-50 border">
            <div className="text-sm text-gray-600">Token #{queryTokenId} 的 Owner</div>
            {isOwnerFetching ? (
              <div className="mt-1 text-sm text-gray-500">查询中...</div>
            ) : isOwnerError ? (
              <div className="mt-1 text-sm text-amber-600">该 tokenId 不存在</div>
            ) : ownerOfResult !== undefined ? (
              <div className="mt-1 text-base font-mono break-all text-gray-900">
                {String(ownerOfResult)}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

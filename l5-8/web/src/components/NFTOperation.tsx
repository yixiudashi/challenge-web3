import { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useConnection } from 'wagmi';
import { isAddress } from 'viem';
import { MNFTABI } from '../constants/abi';
import { MNFTAddress } from '../constants/addresses';
import { formatContractError } from '../utils/formatContractError';
import { ErrorMessage } from './ErrorMessage';

export const NFTOperation = () => {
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
    mintMutate({
      abi: MNFTABI,
      address: MNFTAddress,
      functionName: 'mint',
      args: [mintTo as `0x${string}`, BigInt(mintTokenId)],
    });
  };

  const handleQueryOwner = () => {
    if (queryTokenId === '' || !/^\d+$/.test(queryTokenId)) return;
    refetchOwner();
  };

  const canMint = mintTo && mintTokenId && isAddress(mintTo) && /^\d+$/.test(mintTokenId) && !isMintPending;
  const canQuery = queryTokenId !== '' && /^\d+$/.test(queryTokenId);

  return (
    <div className="card w-full bg-base-100 shadow-xl border border-base-300">
      <div className="card-body gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="avatar placeholder">
            <div className="bg-primary/20 text-primary rounded-xl w-10">
              <span className="text-xl">🖼️</span>
            </div>
          </div>
          <h2 className="card-title text-lg">NFT 操作</h2>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold text-base-content">铸造 NFT</h3>
          <input
            type="text"
            value={mintTo}
            onChange={(e) => setMintTo(e.target.value)}
            placeholder="接收地址 0x..."
            className="input input-bordered input-primary w-full font-mono text-sm"
          />
          <input
            type="text"
            value={mintTokenId}
            onChange={(e) => setMintTokenId(e.target.value)}
            placeholder="Token ID（正整数）"
            className="input input-bordered input-primary w-full font-mono text-sm"
          />
          {(mintError || mintReceiptError) && (
            <ErrorMessage>{formatContractError(mintError || mintReceiptError, { contextFallback: '❌ 铸造失败' })}</ErrorMessage>
          )}
          <button onClick={handleMint} disabled={!canMint} className="btn btn-primary w-full">
            {isMintPending ? '处理中...' : isMintSuccess ? '✅ 铸造成功' : '🪙 铸造'}
          </button>
          {mintHash && <p className="text-xs font-mono text-base-content/60 break-all">{mintHash}</p>}
        </div>

        <div className="divider" />

        <div className="space-y-4">
          <h3 className="font-semibold text-base-content">查询 Token 归属</h3>
          <input
            type="text"
            value={queryTokenId}
            onChange={(e) => setQueryTokenId(e.target.value)}
            placeholder="输入 Token ID"
            className="input input-bordered input-primary w-full font-mono text-sm"
          />
          <button onClick={handleQueryOwner} disabled={!canQuery} className="btn btn-neutral">
            🔍 查询 Owner
          </button>
          {ownerOfResult !== undefined && ownerOfResult !== null && (
            <div className="bg-base-200 rounded-xl p-4 border border-base-300">
              <p className="text-sm text-base-content/70">Token #{queryTokenId} 的 Owner</p>
              {isOwnerFetching ? (
                <p className="mt-1.5 text-sm text-base-content/60">查询中...</p>
              ) : isOwnerError ? (
                <p className="mt-1.5 text-sm text-warning">该 tokenId 不存在</p>
              ) : ownerOfResult !== undefined ? (
                <p className="mt-1.5 text-sm font-mono break-all text-base-content">{String(ownerOfResult)}</p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

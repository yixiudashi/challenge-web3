import { useEffect } from 'react';
import { useConnection, useReadContract } from 'wagmi';
import { formatEther } from 'viem';
import { TokenABI } from '../../constants/abi';
import { TokenAddress } from '../../constants/addresses';

type TokenBalanceProps = {
  /** 变化时触发重新拉取余额（如交易成功后的递增值） */
  invalidateKey?: number;
};

export const TokenBalance = ({ invalidateKey }: TokenBalanceProps) => {
  const { address } = useConnection();
  const { data: balance, refetch } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  useEffect(() => {
    if (invalidateKey !== undefined) refetch();
  }, [invalidateKey, refetch]);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300">
      <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">Token Balance</p>
      <p className="mt-1.5 text-2xl font-bold font-mono text-base-content">
        {balance !== undefined ? formatEther(balance as bigint) : '0'}
      </p>
    </div>
  );
};

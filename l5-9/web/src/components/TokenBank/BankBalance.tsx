import { useEffect } from 'react';
import { useConnection, useReadContract } from 'wagmi';
import { formatEther } from 'viem';
import { TokenABI, TokenBankABI } from '../../constants/abi';
import { TokenAddress, TokenBankAddress } from '../../constants/addresses';

type BankBalanceProps = {
  /** 变化时触发重新拉取（如交易成功后的递增值） */
  invalidateKey?: number;
};

export const BankBalance = ({ invalidateKey }: BankBalanceProps) => {
  const { address } = useConnection();
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'allowance',
    args: address ? [address, TokenBankAddress] : undefined,
    query: { enabled: !!address },
  });
  const { data: bankBalance, refetch: refetchBankBalance } = useReadContract({
    abi: TokenBankABI,
    address: TokenBankAddress,
    functionName: 'balances',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  useEffect(() => {
    if (invalidateKey !== undefined) {
      refetchAllowance();
      refetchBankBalance();
    }
  }, [invalidateKey, refetchAllowance, refetchBankBalance]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="bg-base-200 rounded-xl p-4 border border-base-300">
        <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">授权额度</p>
        <p className="mt-1.5 text-xl font-bold font-mono text-base-content">{allowance !== undefined ? formatEther(allowance as bigint) : '0'}</p>
        <p className="text-xs text-base-content/60 mt-1">Token 授权给 Bank 的金额</p>
      </div>
      <div className="bg-base-200 rounded-xl p-4 border border-base-300">
        <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">Bank 余额</p>
        <p className="mt-1.5 text-xl font-bold font-mono text-base-content">{bankBalance !== undefined ? formatEther(bankBalance as bigint) : '0'}</p>
        <p className="text-xs text-base-content/60 mt-1">在 Bank 中存储的金额</p>
      </div>
    </div>
  );
};

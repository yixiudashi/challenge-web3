import { useEffect, useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther } from 'viem';
import { TokenBankABI } from '../../constants/abi';
import { TokenBankAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';

type WithdrawFormProps = {
  withdrawAmount: string;
  setWithdrawAmount: (v: string) => void;
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
  setTransactionError: (msg: string | null) => void;
};

export const WithdrawForm = ({
  withdrawAmount,
  setWithdrawAmount,
  onTxSent,
  onTxSuccess,
  setTransactionError,
}: WithdrawFormProps) => {
  const [localError, setLocalError] = useState<string | null>(null);

  const { mutate, data: hash, isPending, error } = useWriteContract();
  const { isSuccess, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handleWithdraw = () => {
    setTransactionError(null);
    setLocalError(null);
    if (!withdrawAmount) {
      setTransactionError('❌ 请输入取款金额');
      return;
    }
    const num = parseFloat(withdrawAmount);
    if (isNaN(num) || num <= 0) {
      setTransactionError('❌ 请输入有效的金额');
      return;
    }
    mutate({
      abi: TokenBankABI,
      address: TokenBankAddress,
      functionName: 'withdraw',
      args: [parseEther(withdrawAmount)],
    });
  };

  const canWithdraw = withdrawAmount && parseFloat(withdrawAmount) > 0 && !isPending;

  useEffect(() => {
    if (hash) onTxSent(hash);
  }, [hash, onTxSent]);

  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        setLocalError('❌ 交易失败：请检查余额或授权额度');
      } else {
        setLocalError(null);
      }
    }
  }, [receipt]);

  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setLocalError(null);
      setWithdrawAmount('');
      onTxSuccess();
    }
  }, [isSuccess, setWithdrawAmount, onTxSuccess, setTransactionError]);

  const errMsg = localError || (error || receiptError ? formatContractError(error || receiptError, { context: 'bank' }) : null);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-success">
      <h3 className="font-semibold text-base-content mb-3">💸 取款</h3>
      <div className="space-y-3">
        <input
          type="number"
          value={withdrawAmount}
          onChange={(e) => {
            setWithdrawAmount(e.target.value);
            setTransactionError(null);
          }}
          placeholder="取款金额"
          className="input input-bordered input-primary w-full font-mono text-sm"
        />
        <button onClick={handleWithdraw} disabled={!canWithdraw} className="btn btn-success w-full">
          {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '💸 取款'}
        </button>
        {errMsg && <ErrorMessage>{errMsg}</ErrorMessage>}
      </div>
    </div>
  );
};

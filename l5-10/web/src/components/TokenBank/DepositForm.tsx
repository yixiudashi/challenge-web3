import { useEffect, useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther } from 'viem';
import { TokenBankABI } from '../../constants/abi';
import { TokenBankAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';

type DepositFormProps = {
  depositAmount: string;
  setDepositAmount: (v: string) => void;
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
  setTransactionError: (msg: string | null) => void;
};

export const DepositForm = ({
  depositAmount,
  setDepositAmount,
  onTxSent,
  onTxSuccess,
  setTransactionError,
}: DepositFormProps) => {
  const [localError, setLocalError] = useState<string | null>(null);

  const { mutate, data: hash, isPending, error } = useWriteContract();
  const { isSuccess, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handleDeposit = () => {
    setTransactionError(null);
    setLocalError(null);
    if (!depositAmount) {
      setTransactionError('❌ 请输入存入金额');
      return;
    }
    const num = parseFloat(depositAmount);
    if (isNaN(num) || num <= 0) {
      setTransactionError('❌ 请输入有效的金额');
      return;
    }
    mutate({
      abi: TokenBankABI,
      address: TokenBankAddress,
      functionName: 'deposit',
      args: [parseEther(depositAmount)],
    });
  };

  const canDeposit = depositAmount && parseFloat(depositAmount) > 0 && !isPending;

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
      setDepositAmount('');
      onTxSuccess();
    }
  }, [isSuccess, setDepositAmount, onTxSuccess, setTransactionError]);

  const errMsg = localError || (error || receiptError ? formatContractError(error || receiptError, { context: 'bank' }) : null);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-primary">
      <h3 className="font-semibold text-base-content mb-3">💰 存入</h3>
      <div className="space-y-3">
        <input
          type="number"
          value={depositAmount}
          onChange={(e) => {
            setDepositAmount(e.target.value);
            setTransactionError(null);
          }}
          placeholder="存入金额"
          className="input input-bordered input-primary w-full font-mono text-sm"
        />
        <button onClick={handleDeposit} disabled={!canDeposit} className="btn btn-primary w-full">
          {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '💰 存入'}
        </button>
        {errMsg && <ErrorMessage>{errMsg}</ErrorMessage>}
      </div>
    </div>
  );
};

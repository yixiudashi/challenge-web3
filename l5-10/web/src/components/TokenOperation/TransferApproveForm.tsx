import { useEffect, useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, isAddress } from 'viem';
import { TokenABI } from '../../constants/abi';
import { TokenAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';

type TransferApproveFormProps = {
  to: string;
  amount: string;
  setAmount: (v: string) => void;
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
};

export const TransferApproveForm = ({
  to,
  amount,
  setAmount,
  onTxSent,
  onTxSuccess,
}: TransferApproveFormProps) => {
  const [transactionError, setTransactionError] = useState<string | null>(null);

  const { mutate, data: hash, isPending, error } = useWriteContract();
  const { isSuccess, isFetching: isWaitingReceipt, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });
  const isProcessing = isPending || isWaitingReceipt;

  const handleTransfer = () => {
    setTransactionError(null);
    if (!to || !amount || !isAddress(to)) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;
    mutate({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'transfer',
      args: [to as `0x${string}`, parseEther(amount)],
    });
  };

  const handleApprove = () => {
    setTransactionError(null);
    if (!to || !amount || !isAddress(to)) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;
    mutate({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'approve',
      args: [to as `0x${string}`, parseEther(amount)],
    });
  };

  const canTransfer = to && amount && isAddress(to) && parseFloat(amount) > 0 && !isProcessing;
  const canApprove = to && amount && isAddress(to) && parseFloat(amount) > 0 && !isProcessing;

  useEffect(() => {
    if (hash) onTxSent(hash);
  }, [hash, onTxSent]);

  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        setTransactionError('❌ 交易失败：余额不足或合约执行被回退');
      } else {
        setTransactionError(null);
      }
    }
  }, [receipt]);

  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setAmount('');
      onTxSuccess();
    }
  }, [isSuccess, setAmount, onTxSuccess]);

  return (
    <>
      {(error || receiptError || transactionError) && (
        <ErrorMessage>
          {transactionError || formatContractError(error || receiptError, { context: 'transfer' })}
        </ErrorMessage>
      )}

      <div className="flex gap-3 flex-wrap">
        <button onClick={handleTransfer} disabled={!canTransfer} className="btn btn-primary flex-1 min-w-0">
          {isProcessing ? '处理中...' : isSuccess ? '✅ 成功' : '💸 转账'}
        </button>
        <button onClick={handleApprove} disabled={!canApprove} className="btn btn-neutral flex-1 min-w-0">
          {isProcessing ? '处理中...' : isSuccess ? '✅ 成功' : '🔐 授权'}
        </button>
      </div>
    </>
  );
};

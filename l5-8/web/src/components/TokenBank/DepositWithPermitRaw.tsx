import { useCallback, useEffect, useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, isAddress } from 'viem';
import { TokenBankABI } from '../../constants/abi';
import { TokenBankAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';

/** 校验 bytes32 hex 字符串（0x + 64 位十六进制） */
function isBytes32Hex(value: string): value is `0x${string}` {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}

type DepositWithPermitRawProps = {
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
  setTransactionError: (msg: string | null) => void;
};

export const DepositWithPermitRaw = ({ onTxSent, onTxSuccess, setTransactionError }: DepositWithPermitRawProps) => {
  const [rawOwner, setRawOwner] = useState('');
  const [rawAmount, setRawAmount] = useState('');
  const [rawDeadline, setRawDeadline] = useState('');
  const [rawV, setRawV] = useState('');
  const [rawR, setRawR] = useState('');
  const [rawS, setRawS] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const { mutate: depositWithPermit, data: hash, isPending, error: writeError } = useWriteContract();
  const { isSuccess, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handleSubmitRawSignature = useCallback(() => {
    setTransactionError(null);
    setLocalError(null);
    if (!rawOwner || !isAddress(rawOwner)) {
      setLocalError('❌ 请输入有效的 owner 地址');
      return;
    }
    if (!rawAmount || parseFloat(rawAmount) <= 0) {
      setLocalError('❌ 请输入有效的金额');
      return;
    }
    const deadlineNum = rawDeadline.trim() ? Math.floor(Number(rawDeadline)) : undefined;
    if (deadlineNum === undefined || Number.isNaN(deadlineNum) || deadlineNum <= 0) {
      setLocalError('❌ 请输入有效的 deadline（Unix 时间戳，秒）');
      return;
    }
    const vNum = rawV.trim() ? Number(rawV) : undefined;
    if (vNum === undefined || Number.isNaN(vNum) || (vNum !== 27 && vNum !== 28)) {
      setLocalError('❌ v 应为 27 或 28');
      return;
    }
    if (!isBytes32Hex(rawR.trim())) {
      setLocalError('❌ r 应为 0x 开头的 64 位十六进制（bytes32）');
      return;
    }
    if (!isBytes32Hex(rawS.trim())) {
      setLocalError('❌ s 应为 0x 开头的 64 位十六进制（bytes32）');
      return;
    }
    const value = parseEther(rawAmount);
    const deadline = BigInt(deadlineNum);
    depositWithPermit({
      abi: TokenBankABI,
      address: TokenBankAddress,
      functionName: 'depositWithPermit',
      args: [
        rawOwner as `0x${string}`,
        value,
        deadline,
        vNum as 27 | 28,
        rawR.trim() as `0x${string}`,
        rawS.trim() as `0x${string}`,
      ],
    });
  }, [rawOwner, rawAmount, rawDeadline, rawV, rawR, rawS, depositWithPermit, setTransactionError]);

  useEffect(() => {
    if (hash) onTxSent(hash);
  }, [hash, onTxSent]);

  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        setLocalError('❌ 交易失败：请检查余额或签名是否有效');
      } else {
        setLocalError(null);
      }
    }
  }, [receipt]);

  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setLocalError(null);
      setRawOwner('');
      setRawAmount('');
      setRawDeadline('');
      setRawV('');
      setRawR('');
      setRawS('');
      onTxSuccess();
    }
  }, [isSuccess, onTxSuccess, setTransactionError]);

  const canSubmit =
    !!rawOwner &&
    isAddress(rawOwner) &&
    !!rawAmount &&
    parseFloat(rawAmount) > 0 &&
    !!rawDeadline &&
    !Number.isNaN(Number(rawDeadline)) &&
    (Number(rawV) === 27 || Number(rawV) === 28) &&
    isBytes32Hex(rawR.trim()) &&
    isBytes32Hex(rawS.trim()) &&
    !isPending;

  const errMsg =
    localError ||
    (writeError || receiptError ? formatContractError(writeError || receiptError, { context: 'bank' }) : null);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-accent">
      <h3 className="font-semibold text-base-content mb-3">📥 输入已有签名信息存入</h3>
      <p className="text-xs text-base-content/60 mb-3">粘贴 Permit 的 owner、金额、deadline、v、r、s 后提交</p>
      <div className="space-y-2">
        <input
          type="text"
          value={rawOwner}
          onChange={(e) => { setRawOwner(e.target.value); setLocalError(null); }}
          placeholder="owner 地址 0x..."
          className="input input-bordered input-sm w-full font-mono text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={rawAmount}
            onChange={(e) => { setRawAmount(e.target.value); setLocalError(null); }}
            placeholder="金额"
            className="input input-bordered input-sm w-full font-mono text-sm"
          />
          <input
            type="text"
            value={rawDeadline}
            onChange={(e) => { setRawDeadline(e.target.value); setLocalError(null); }}
            placeholder="deadline (Unix 秒)"
            className="input input-bordered input-sm w-full font-mono text-sm"
          />
        </div>
        <input
          type="text"
          value={rawV}
          onChange={(e) => { setRawV(e.target.value); setLocalError(null); }}
          placeholder="v (27 或 28)"
          className="input input-bordered input-sm w-full font-mono text-sm max-w-[6rem]"
        />
        <input
          type="text"
          value={rawR}
          onChange={(e) => { setRawR(e.target.value); setLocalError(null); }}
          placeholder="r (0x + 64 位十六进制)"
          className="input input-bordered input-sm w-full font-mono text-xs"
        />
        <input
          type="text"
          value={rawS}
          onChange={(e) => { setRawS(e.target.value); setLocalError(null); }}
          placeholder="s (0x + 64 位十六进制)"
          className="input input-bordered input-sm w-full font-mono text-xs"
        />
        <button
          onClick={handleSubmitRawSignature}
          disabled={!canSubmit}
          className="btn btn-accent btn-sm w-full"
        >
          {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '📥 使用已有签名存入'}
        </button>
        {errMsg && <ErrorMessage>{errMsg}</ErrorMessage>}
      </div>
    </div>
  );
};

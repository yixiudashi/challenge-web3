import { useCallback, useEffect, useState } from 'react';
import {
  useChainId,
  useConnection,
  useReadContract,
  useSignTypedData,
  useWaitForTransactionReceipt,
  useWriteContract,
} from 'wagmi';
import { parseEther, maxUint256, type Hex } from 'viem';
import { TokenABI, TokenBankABI } from '../../constants/abi';
import { TokenAddress, TokenBankAddress, Permit2Address } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';
import { PERMIT2_SIGNATURE_TRANSFER_TYPES } from '../TokenOperation/constants';

type DepositWithPermit2Props = {
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
  setTransactionError: (msg: string | null) => void;
};

/** Generate an unordered nonce for Permit2 (wordPos in high bits, bitPos in low 8 bits). New each call. */
function nextPermit2Nonce(): bigint {
  const wordPos = Math.floor(Date.now() / 1000);
  const bitPos = Math.floor(Math.random() * 256) % 256;
  return (BigInt(wordPos) << BigInt(8)) | BigInt(bitPos);
}

/** Permit2 合约要求 v 为 27 或 28，部分钱包返回 0/1，需规范化。 */
function normalizeSignature(sig: Hex): Hex {
  if (typeof sig !== 'string' || !sig.startsWith('0x')) return sig;
  const raw = sig.slice(2);
  if (raw.length === 130) {
    const v = parseInt(raw.slice(128), 16);
    if (v === 0 || v === 1) return (`0x${raw.slice(0, 128)}${(v + 27).toString(16).padStart(2, '0')}`) as Hex;
  }
  return sig;
}

export const DepositWithPermit2 = ({ onTxSent, onTxSuccess, setTransactionError }: DepositWithPermit2Props) => {
  const { address } = useConnection();
  const chainId = useChainId();
  const [amount, setAmount] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const { data: permit2Allowance, refetch: refetchPermit2Allowance } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'allowance',
    args: address ? [address, Permit2Address] : undefined,
    query: { enabled: !!address },
  });
  const { mutate: signPermit2, isPending: isSigning, error: signError } = useSignTypedData();
  const {
    mutate: depositWithPermit2,
    data: hash,
    isPending: isDepositPending,
    error: writeError,
  } = useWriteContract();
  const {
    mutate: approvePermit2,
    isPending: isApprovePending,
    data: approveHash,
    error: approveError,
  } = useWriteContract();
  const { isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });
  const { isSuccess, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handleApprovePermit2 = useCallback(() => {
    setTransactionError(null);
    setLocalError(null);
    approvePermit2({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'approve',
      args: [Permit2Address, maxUint256],
    });
  }, [approvePermit2, setTransactionError]);

  const handlePermit2AndDeposit = useCallback(() => {
    setTransactionError(null);
    setLocalError(null);
    if (!address || !amount) {
      setTransactionError('❌ 请输入存入金额');
      return;
    }
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) {
      setTransactionError('❌ 请输入有效的金额');
      return;
    }
    const value = parseEther(amount);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const nonce = nextPermit2Nonce();

    console.log('permit2 message', {
      domain: {
        name: 'Permit2',
        chainId,
        verifyingContract: Permit2Address,
      },
      types: PERMIT2_SIGNATURE_TRANSFER_TYPES,
      primaryType: 'PermitTransferFrom',
      message: {
        permitted: {
          token: TokenAddress,
          amount: value,
        },
        spender: TokenBankAddress,
        nonce,
        deadline,
      },
    });

    signPermit2(
      {
        domain: {
          name: 'Permit2',
          chainId,
          verifyingContract: Permit2Address,
        },
        types: PERMIT2_SIGNATURE_TRANSFER_TYPES,
        primaryType: 'PermitTransferFrom',
        message: {
          permitted: {
            token: TokenAddress,
            amount: value,
          },
          spender: TokenBankAddress,
          nonce,
          deadline,
        },
      },
      {
        onSuccess(signature) {
          if (!signature || !address) return;
          const permit = {
            permitted: { token: TokenAddress, amount: value },
            nonce,
            deadline,
          };
          const transferDetails = {
            to: TokenBankAddress,
            requestedAmount: value,
          };
          console.log('permit2 deposit', {
            permit,
            transferDetails,
            signature,
          });
          const normalizedSig = normalizeSignature(signature as Hex);
          depositWithPermit2({
            abi: TokenBankABI,
            address: TokenBankAddress,
            functionName: 'depositWithPermit2',
            args: [permit, transferDetails, signature],
          });
        },
        onError() {
          // 用户取消签名等，由 signError 展示
        },
      }
    );
  }, [address, amount, chainId, signPermit2, depositWithPermit2, setTransactionError]);

  useEffect(() => {
    if (approveHash) onTxSent(approveHash);
  }, [approveHash, onTxSent]);

  useEffect(() => {
    if (isApproveSuccess) refetchPermit2Allowance();
  }, [isApproveSuccess, refetchPermit2Allowance]);

  useEffect(() => {
    if (hash) onTxSent(hash);
  }, [hash, onTxSent]);

  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        setLocalError('❌ 交易失败：请确认已对 Permit2 授权 Token，或签名有效');
      } else {
        setLocalError(null);
      }
    }
  }, [receipt]);

  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setLocalError(null);
      setAmount('');
      onTxSuccess();
    }
  }, [isSuccess, onTxSuccess, setTransactionError]);

  const isProcessing = isSigning || isDepositPending || isApprovePending;
  const requestedAmount = amount && parseFloat(amount) > 0 ? parseEther(amount) : BigInt(0);
  const allowance = (permit2Allowance as bigint) ?? BigInt(0);
  const needsPermit2Approval = requestedAmount > BigInt(0) && allowance < requestedAmount;
  const canSubmit = !!address && !!amount && parseFloat(amount) > 0 && !isProcessing;
  const canApprove = !!address && !isProcessing;

  const errMsg =
    localError ||
    (approveError ? formatContractError(approveError, { context: 'approve' }) : null) ||
    (signError ? formatContractError(signError, { context: 'Permit2' }) : null) ||
    (writeError || receiptError ? formatContractError(writeError || receiptError, { context: 'bank' }) : null);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-info">
      <h3 className="font-semibold text-base-content mb-3">✍️ Permit2 签名并存入</h3>
      <p className="text-xs text-base-content/60 mb-3">
        使用 Uniswap Permit2：需先对 Permit2 合约授权 Token，再签名即可存入 Bank
      </p>
      {needsPermit2Approval && (
        <p className="text-xs text-warning mb-2">⚠️ 请先点击下方「授权 Permit2」按钮</p>
      )}
      <div className="space-y-3">
        <input
          type="number"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setTransactionError(null);
          }}
          placeholder="存入金额"
          className="input input-bordered input-primary w-full font-mono text-sm"
        />
        <button
          onClick={handleApprovePermit2}
          disabled={!canApprove}
          className="btn btn-outline btn-warning w-full"
          title="一次性授权：Token 授权给 Permit2 合约"
        >
          {isApprovePending ? '授权中...' : isApproveSuccess ? '✅ 已授权' : '🔐 授权 Permit2'}
        </button>
        <button
          onClick={handlePermit2AndDeposit}
          disabled={!canSubmit}
          className="btn btn-info w-full"
          title="Permit2 签名后调用 depositWithPermit2"
        >
          {isProcessing ? '处理中...' : isSuccess ? '✅ 成功' : '✍️ Permit2 签名并存入'}
        </button>
        {errMsg && <ErrorMessage>{errMsg}</ErrorMessage>}
      </div>
    </div>
  );
};

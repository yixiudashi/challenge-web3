import { useCallback, useEffect, useState } from 'react';
import { useConnection, useReadContract, useSignTypedData, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { parseEther, parseSignature } from 'viem';
import { TokenABI, TokenBankABI } from '../../constants/abi';
import { TokenAddress, TokenBankAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';
import { PERMIT_TYPES } from '../TokenOperation/constants';

type DepositWithPermitProps = {
  onTxSent: (hash: `0x${string}`) => void;
  onTxSuccess: () => void;
  setTransactionError: (msg: string | null) => void;
};

export const DepositWithPermit = ({ onTxSent, onTxSuccess, setTransactionError }: DepositWithPermitProps) => {
  const { address } = useConnection();
  const [amount, setAmount] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const { data: eip712Domain } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'eip712Domain',
  });
  const { data: nonce } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'nonces',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { mutate: signPermit, isPending: isSigning, error: signError } = useSignTypedData();
  const { mutate: depositWithPermit, data: hash, isPending: isDepositPending, error: writeError } = useWriteContract();
  const { isSuccess, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handlePermitAndDeposit = useCallback(() => {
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
    const nonceVal =
      nonce != null && (typeof nonce === 'bigint' || typeof nonce === 'number' || typeof nonce === 'string')
        ? BigInt(nonce)
        : undefined;
    if (nonceVal === undefined || !eip712Domain) {
      setLocalError('❌ 无法获取 nonce 或 EIP-712 域，请稍后重试');
      return;
    }

    const value = parseEther(amount);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const [/* fields */, name, version, chainId, verifyingContract] = eip712Domain as [
      string,
      string,
      string,
      bigint,
      `0x${string}`,
    ];

    signPermit(
      {
        domain: {
          name,
          version: version.toString(),
          chainId: Number(chainId),
          verifyingContract,
        },
        types: PERMIT_TYPES,
        primaryType: 'Permit',
        message: {
          owner: address,
          spender: TokenBankAddress,
          value,
          nonce: nonceVal,
          deadline,
        },
      },
      {
        onSuccess(sig) {
          if (!sig || !address) return;
          const { v, r, s } = parseSignature(sig);
          depositWithPermit({
            abi: TokenBankABI,
            address: TokenBankAddress,
            functionName: 'depositWithPermit',
            args: [address, value, deadline, v, r, s],
          });
        },
        onError() {
          // 用户取消签名等，由 signError 展示
        },
      }
    );
  }, [address, amount, nonce, eip712Domain, signPermit, depositWithPermit, setTransactionError]);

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
      setAmount('');
      onTxSuccess();
    }
  }, [isSuccess, onTxSuccess, setTransactionError]);

  const isProcessing = isSigning || isDepositPending;
  const canSubmit =
    !!address &&
    !!amount &&
    parseFloat(amount) > 0 &&
    nonce !== undefined &&
    !!eip712Domain &&
    !isProcessing;

  const errMsg =
    localError ||
    (signError ? formatContractError(signError, { context: 'transfer' }) : null) ||
    (writeError || receiptError ? formatContractError(writeError || receiptError, { context: 'bank' }) : null);

  return (
    <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-secondary">
      <h3 className="font-semibold text-base-content mb-3">✍️ Permit 签名并存入</h3>
      <p className="text-xs text-base-content/60 mb-3">无需先 approve，一次签名即可授权并存入 Bank</p>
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
          onClick={handlePermitAndDeposit}
          disabled={!canSubmit}
          className="btn btn-secondary w-full"
          title="EIP-2612 签名后直接调用 depositWithPermit"
        >
          {isProcessing ? '处理中...' : isSuccess ? '✅ 成功' : '✍️ Permit 签名并存入'}
        </button>
        {errMsg && <ErrorMessage>{errMsg}</ErrorMessage>}
      </div>
    </div>
  );
};

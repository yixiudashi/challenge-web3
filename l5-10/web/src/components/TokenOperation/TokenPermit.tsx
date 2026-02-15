import { useCallback, useState } from 'react';
import { useConnection, useReadContract, useSignTypedData } from 'wagmi';
import { parseEther, isAddress, parseSignature, formatEther } from 'viem';
import { TokenABI } from '../../constants/abi';
import { TokenAddress } from '../../constants/addresses';
import { ErrorMessage } from '../ErrorMessage';
import { formatContractError } from '../../utils/formatContractError';
import { PERMIT_TYPES } from './constants';

type TokenPermitProps = {
  to: string;
  amount: string;
};

type SignedPermitInfo = {
  owner: `0x${string}`;
  spender: `0x${string}`;
  value: bigint;
  deadline: bigint;
  v: number;
  r: `0x${string}`;
  s: `0x${string}`;
  signature: `0x${string}`;
};

export const TokenPermit = ({ to, amount }: TokenPermitProps) => {
  const { address } = useConnection();
  const [signedPermit, setSignedPermit] = useState<SignedPermitInfo | null>(null);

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

  const handlePermitSign = useCallback(() => {
    const [fields, name, version, chainId, verifyingContract] = eip712Domain as [
      string,
      string,
      string,
      bigint,
      `0x${string}`,
    ];
    const nonceVal =
      nonce != null && (typeof nonce === 'bigint' || typeof nonce === 'number' || typeof nonce === 'string')
        ? BigInt(nonce)
        : undefined;
    if (!address || !to || !amount || !isAddress(to) || nonceVal === undefined || !eip712Domain) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;
    const value = parseEther(amount);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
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
          spender: to as `0x${string}`,
          value,
          nonce: nonceVal,
          deadline,
        },
      },
      {
        onSuccess(sig) {
          if (sig) {
            const { r, s, v } = parseSignature(sig);
            setSignedPermit({
              owner: address,
              spender: to as `0x${string}`,
              value,
              deadline,
              v: Number(v),
              r,
              s,
              signature: sig,
            });
          }
        },
        onError() {
          // 用户取消签名：仅通过 signError 在 UI 展示，不向上抛出
        },
      }
    );
  }, [address, to, amount, nonce, eip712Domain, signPermit]);

  const canPermitSign =
    !!address &&
    !!to &&
    !!amount &&
    isAddress(to) &&
    parseFloat(amount) > 0 &&
    nonce !== undefined &&
    !!eip712Domain &&
    !isSigning;

  return (
    <>
      {signError && (
        <ErrorMessage>{formatContractError(signError, { context: 'transfer' })}</ErrorMessage>
      )}
      <button
        onClick={handlePermitSign}
        disabled={!canPermitSign}
        className="btn btn-outline flex-1 min-w-0"
        title="EIP-2612 离线签名，仅展示签名结果，不提交上链"
      >
        {isSigning ? '签名中...' : '✍️ Permit 离线签名'}
      </button>

      {signedPermit && (
        <div className="w-full rounded-xl border border-base-300 bg-base-200 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">Permit 签名结果</p>
          <dl className="text-xs font-mono space-y-1.5">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">owner:</dt>
              <dd className="break-all">{signedPermit.owner}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">spender:</dt>
              <dd className="break-all">{signedPermit.spender}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">value:</dt>
              <dd>{formatEther(signedPermit.value)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">deadline:</dt>
              <dd>{String(signedPermit.deadline)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">v:</dt>
              <dd>{signedPermit.v}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">r:</dt>
              <dd className="break-all">{signedPermit.r}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">s:</dt>
              <dd className="break-all">{signedPermit.s}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-base-content/60">signature:</dt>
              <dd className="break-all text-base-content/70">{signedPermit.signature}</dd>
            </div>
          </dl>
        </div>
      )}
    </>
  );
};

import { useState, useCallback } from 'react';
import { TokenBalance } from './TokenBalance';
import { TransferApproveForm } from './TransferApproveForm';
import { TokenPermit } from './TokenPermit';

export const TokenOperation = () => {
  const [to, setTo] = useState('0x8838E134251Fc0DEDD81a6AC845072a831248b4b');
  const [amount, setAmount] = useState('');
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | undefined>(undefined);
  const [lastTxSuccess, setLastTxSuccess] = useState(false);
  const [balanceInvalidateKey, setBalanceInvalidateKey] = useState(0);

  const onTxSent = useCallback((hash: `0x${string}`) => {
    setLastTxHash(hash);
    setLastTxSuccess(false);
  }, []);

  const onTxSuccess = useCallback(() => {
    setLastTxSuccess(true);
    setBalanceInvalidateKey((k) => k + 1);
  }, []);

  return (
    <div className="card w-full bg-base-100 shadow-xl border border-base-300">
      <div className="card-body gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="avatar placeholder">
            <div className="bg-primary/20 text-primary rounded-xl w-10">
              <span className="text-xl">🪙</span>
            </div>
          </div>
          <h2 className="card-title text-lg">转账 / 授权</h2>
        </div>

        <TokenBalance invalidateKey={balanceInvalidateKey} />

        <div className="space-y-4">
          <input
            type="text"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="接收地址 0x..."
            className="input input-bordered input-primary w-full font-mono text-sm"
          />
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="转账金额"
            className="input input-bordered input-primary w-full font-mono text-sm"
          />

          <TransferApproveForm
            to={to}
            amount={amount}
            setAmount={setAmount}
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
          />

          <div className="flex gap-3 flex-wrap items-start">
            <TokenPermit to={to} amount={amount} />
          </div>

          {lastTxHash && (
            <p className="text-xs font-mono text-base-content/60 break-all">
              {lastTxSuccess ? '✅ ' : ''}
              {lastTxHash}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

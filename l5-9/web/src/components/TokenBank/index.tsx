import { useState, useCallback } from 'react';
import { BankBalance } from './BankBalance';
import { DepositForm } from './DepositForm';
import { DepositWithPermit } from './DepositWithPermit';
import { DepositWithPermit2 } from './DepositWithPermit2';
import { DepositWithPermitRaw } from './DepositWithPermitRaw';
import { WithdrawForm } from './WithdrawForm';
import { ErrorMessage } from '../ErrorMessage';

export const TokenBank = () => {
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [transactionError, setTransactionError] = useState<string | null>(null);
  const [balanceInvalidateKey, setBalanceInvalidateKey] = useState(0);
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | undefined>(undefined);
  const [lastTxSuccess, setLastTxSuccess] = useState(false);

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
              <span className="text-xl">🏦</span>
            </div>
          </div>
          <h2 className="card-title text-lg">Token Bank</h2>
        </div>

        <BankBalance invalidateKey={balanceInvalidateKey} />

        <div className="space-y-4">
          <DepositForm
            depositAmount={depositAmount}
            setDepositAmount={setDepositAmount}
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
            setTransactionError={setTransactionError}
          />

          <DepositWithPermit
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
            setTransactionError={setTransactionError}
          />

          <DepositWithPermit2
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
            setTransactionError={setTransactionError}
          />

          <DepositWithPermitRaw
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
            setTransactionError={setTransactionError}
          />

          <WithdrawForm
            withdrawAmount={withdrawAmount}
            setWithdrawAmount={setWithdrawAmount}
            onTxSent={onTxSent}
            onTxSuccess={onTxSuccess}
            setTransactionError={setTransactionError}
          />

          {transactionError && <ErrorMessage>{transactionError}</ErrorMessage>}

          {lastTxHash && (
            <p className="text-xs font-mono text-base-content/60 break-all">
              {lastTxSuccess ? '✅ ' : ''}交易哈希: {lastTxHash}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

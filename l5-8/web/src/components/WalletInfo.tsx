'use client';

import { useState } from 'react';
import { useBalance, useConnection, useSendTransaction } from 'wagmi';
import { formatEther, parseEther, isAddress } from 'viem';
import { ErrorMessage } from './ErrorMessage';

export const WalletInfo = () => {
  const { address } = useConnection();
  const { data: balance } = useBalance({ address });
  const { sendTransaction, isPending, isSuccess, reset, error } = useSendTransaction();

  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');

  const handleSend = () => {
    if (!toAddress || !amount) return;
    if (!isAddress(toAddress)) return;
    const value = parseEther(amount);
    if (value <= BigInt(0)) return;
    sendTransaction({ to: toAddress as `0x${string}`, value });
  };

  const amountNum = amount ? Number(amount) : NaN;
  const isValidAmount = !Number.isNaN(amountNum) && amountNum > 0;
  const isValid = toAddress && amount && isAddress(toAddress) && isValidAmount;
  const balanceWei = balance?.value ?? BigInt(0);
  let amountWei = BigInt(0);
  try {
    amountWei = amount && isValidAmount ? parseEther(amount) : BigInt(0);
  } catch {
    amountWei = BigInt(0);
  }
  const insufficientBalance = amountWei > balanceWei;

  const displayBalance = (() => {
    const raw = balance?.value ?? BigInt(0);
    try {
      const str = formatEther(raw);
      const num = Number(str);
      return Number.isFinite(num) ? str : '0';
    } catch {
      return '0';
    }
  })();

  return (
    <div className="card w-full bg-base-100 shadow-xl border border-base-300">
      <div className="card-body gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="avatar placeholder">
            <div className="bg-primary/20 text-primary rounded-xl w-10">
              <span className="text-xl">👛</span>
            </div>
          </div>
          <h2 className="card-title text-lg">Wallet Info</h2>
        </div>

        <div className="space-y-4">
          <div className="bg-base-200 rounded-xl p-4 border border-base-300">
            <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">Wallet Address</p>
            <p className="mt-1.5 text-sm font-mono break-all text-base-content">
              {address}
            </p>
          </div>

          <div className="bg-primary/10 rounded-xl p-4 border border-primary/20">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Balance</p>
            <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-base-content">
              {displayBalance} <span className="text-base font-normal text-base-content/70">ETH</span>
            </p>
          </div>

          <div className="bg-base-200 rounded-xl p-4 border border-base-300 border-l-4 border-l-primary">
            <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60">Send ETH</p>
            <div className="mt-3 space-y-3">
              <input
                type="text"
                placeholder="Recipient address (0x...)"
                value={toAddress}
                onChange={(e) => setToAddress(e.target.value)}
                className="input input-bordered input-primary w-full font-mono text-sm"
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Amount (ETH)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input input-bordered input-primary w-full font-mono text-sm"
              />
              {(error?.message || insufficientBalance) && (
                <ErrorMessage>
                  {insufficientBalance ? '余额不足' : error?.message}
                </ErrorMessage>
              )}
              {isSuccess && (
                <div className="alert alert-success text-sm py-2">
                  <span>Transaction sent successfully.</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleSend}
                disabled={!isValid || isPending || insufficientBalance}
                onFocus={isSuccess ? reset : undefined}
                className={`btn w-full ${isValid && !isPending && !insufficientBalance ? 'btn-primary' : 'btn-disabled'}`}
              >
                {isPending ? 'Sending...' : 'Send ETH'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

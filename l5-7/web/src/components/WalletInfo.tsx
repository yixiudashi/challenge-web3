'use client';

import { useState } from 'react';
import { useBalance, useConnection, useSendTransaction } from 'wagmi';
import { formatEther, parseEther, isAddress } from 'viem';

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

  return (
    <div className="w-full p-8 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl flex flex-col gap-6 animate-fade-in md:p-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
          <span className="text-xl">👛</span>
        </div>
        <h2 className="text-xl font-bold text-gray-900">Wallet Info</h2>
      </div>

      <div className="space-y-5">
        <div className="p-4 rounded-xl bg-gray-50/50 border border-gray-100 hover:bg-gray-50 transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Wallet Address
            </span>
          </div>
          <div className="text-sm font-mono text-gray-900 break-all leading-relaxed">
            {address}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-gradient-to-br from-primary/5 to-secondary/5 border border-primary/10 hover:from-primary/10 hover:to-secondary/10 transition-all">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Balance
            </span>
          </div>
          <div className="text-2xl font-bold text-gray-900 font-mono">
            {formatEther(balance?.value ?? BigInt(0))} <span className="text-lg text-gray-600">ETH</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-gray-50/50 border border-gray-100 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Send ETH
            </span>
          </div>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Recipient address (0x...)"
              value={toAddress}
              onChange={(e) => setToAddress(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm font-mono placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder="Amount (ETH)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-gray-900 text-sm font-mono placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
            {(error?.message || insufficientBalance) && (
              <p className="text-sm text-red-600">
                {insufficientBalance ? 'Insufficient balance' : error?.message}
              </p>
            )}
            {isSuccess && (
              <p className="text-sm text-green-600">Transaction sent successfully.</p>
            )}
            <button
              type="button"
              onClick={handleSend}
              disabled={!isValid || isPending || insufficientBalance}
              onFocus={isSuccess ? reset : undefined}
              className="w-full py-2.5 rounded-lg bg-primary text-white font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isPending ? 'Sending...' : 'Send ETH'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

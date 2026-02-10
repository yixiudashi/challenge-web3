import { useBalance, useConnection } from 'wagmi';
import { formatEther } from 'viem';

export const WalletInfo = () => {
  const { address } = useConnection();
  const { data: balance } = useBalance({ address });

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
      </div>
    </div>
  );
};

import { ConnectButton } from '@rainbow-me/rainbowkit';
import type { NextPage } from 'next';
import Head from 'next/head';
import { useState } from 'react';
import { useConnection } from 'wagmi';
import { WalletInfo } from '../components/WalletInfo';
import { TokenOperation } from '../components/TokenOperation';
import { TokenBank } from '../components/TokenBank';
import { NFTOperation } from '../components/NFTOperation';
import { NFTMarket } from '../components/NFTMarket';

const Home: NextPage = () => {
  const { isConnected } = useConnection();
  const [activeTab, setActiveTab] = useState<'wallet' | 'contract' | 'new' | 'nft' | 'market'>('wallet');

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <Head>
        <title>Token Bank - Web3 Wallet</title>
        <meta
          content="Connect your wallet and manage your tokens"
          name="description"
        />
        <link href="/favicon.ico" rel="icon" />
      </Head>

      <main className="flex-1 py-20 px-8 flex flex-col justify-center items-center md:py-12 md:px-4">
        <div className="w-full max-w-[640px] flex flex-col items-center gap-10">
          {/* Header Section */}
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg mb-2">
              <span className="text-4xl">🏦</span>
            </div>
            <h1 className="m-0 leading-tight text-6xl font-extrabold gradient-text md:text-4xl">
              Token Bank
            </h1>
            <p className="m-0 leading-relaxed text-xl text-gray-600 max-w-[520px] md:text-lg">
              Connect your wallet to view your balance and manage your tokens
            </p>
          </div>

          {/* Connect Button Section */}
          <div className="w-full flex flex-col items-center gap-8">
            <div className="flex justify-center transform transition-transform hover:scale-105">
              <ConnectButton />
            </div>

            {/* Tabs */}
            {isConnected && (
              <div className="w-full">
                {/* Tab Buttons */}
                <div className="flex gap-2 mb-4 bg-gray-100/50 p-1 rounded-xl">
                  <button
                    onClick={() => setActiveTab('wallet')}
                    className={`flex-1 px-6 py-3 rounded-lg font-semibold transition-all ${
                      activeTab === 'wallet'
                        ? 'bg-white shadow-md text-primary'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    👛 钱包信息
                  </button>
                  <button
                    onClick={() => setActiveTab('contract')}
                    className={`flex-1 px-6 py-3 rounded-lg font-semibold transition-all ${
                      activeTab === 'contract'
                        ? 'bg-white shadow-md text-primary'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    ⚙️ Token
                  </button>
                  <button
                    onClick={() => setActiveTab('new')}
                    className={`flex-1 px-6 py-3 rounded-lg font-semibold transition-all ${
                      activeTab === 'new'
                        ? 'bg-white shadow-md text-primary'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    📝 Bank
                  </button>
                  <button
                    onClick={() => setActiveTab('nft')}
                    className={`flex-1 px-6 py-3 rounded-lg font-semibold transition-all ${
                      activeTab === 'nft'
                        ? 'bg-white shadow-md text-primary'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    🖼️ NFT
                  </button>
                  <button
                    onClick={() => setActiveTab('market')}
                    className={`flex-1 px-6 py-3 rounded-lg font-semibold transition-all ${
                      activeTab === 'market'
                        ? 'bg-white shadow-md text-primary'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    🏪 NFT Market
                  </button>
                </div>

                {/* Tab Content */}
                <div className="w-full">
                  {activeTab === 'wallet' && <WalletInfo />}
                  {activeTab === 'contract' && <TokenOperation />}
                  {activeTab === 'new' && <TokenBank />}
                  {activeTab === 'nft' && <NFTOperation />}
                  {activeTab === 'market' && <NFTMarket />}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="flex py-6 border-t border-gray-200/50 bg-white/50 backdrop-blur-sm justify-center items-center">
        <a
          href="https://rainbow.me"
          rel="noopener noreferrer"
          target="_blank"
          className="flex items-center gap-2 text-gray-500 text-sm transition-all hover:text-primary hover:gap-3"
        >
          <span>Made with</span>
          <span className="text-red-500 animate-pulse">❤️</span>
          <span>by your frens at</span>
          <span className="text-primary">🌈</span>
        </a>
      </footer>
    </div>
  );
};

export default Home;

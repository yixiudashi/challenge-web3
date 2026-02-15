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

  const tabs: { id: typeof activeTab; label: string; icon: string }[] = [
    { id: 'wallet', label: '钱包信息', icon: '👛' },
    { id: 'contract', label: 'Token', icon: '🪙' },
    { id: 'new', label: 'Bank', icon: '🏦' },
    { id: 'nft', label: 'NFT', icon: '🖼️' },
    { id: 'market', label: 'NFT Market', icon: '🏪' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-base-200">
      <Head>
        <title>Token Bank - Web3 Wallet</title>
        <meta
          content="Connect your wallet and manage your tokens"
          name="description"
        />
        <link href="/favicon.ico" rel="icon" />
      </Head>

      {/* 顶部栏：标题 + 连接按钮，单行紧凑 */}
      <header className="bg-base-100 border-b border-base-300 px-4 py-3 md:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-content shrink-0">
              <span className="text-xl">🏦</span>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-primary truncate sm:text-2xl">
                Token Bank
              </h1>
              <p className="text-xs text-base-content/60 truncate sm:text-sm">
                连接钱包，管理 Token 与 NFT
              </p>
            </div>
          </div>
          <div className="shrink-0 [&>div]:!rounded-lg">
            <ConnectButton />
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-4 md:px-6 md:py-5 max-w-6xl w-full mx-auto">
        {!isConnected ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-base-content/70 mb-4">连接钱包后即可查看余额与操作</p>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
            {/* 左侧 Tab 导航：大屏横排，小屏可考虑竖排 */}
            <nav
              role="tablist"
              className="lg:w-44 shrink-0 flex flex-row lg:flex-col gap-1 overflow-x-auto scrollbar-none pb-1 lg:pb-0"
              aria-label="功能导航"
            >
              {tabs.map(({ id, label, icon }) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`tab shrink-0 lg:shrink lg:justify-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === id
                      ? 'bg-primary text-primary-content'
                      : 'bg-base-100 hover:bg-base-200 text-base-content/80'
                  }`}
                >
                  {icon} {label}
                </button>
              ))}
            </nav>

            {/* 右侧内容区：占满剩余横向空间 */}
            <div className="flex-1 min-w-0 animate-fade-in">
              {activeTab === 'wallet' && <WalletInfo />}
              {activeTab === 'contract' && <TokenOperation />}
              {activeTab === 'new' && <TokenBank />}
              {activeTab === 'nft' && <NFTOperation />}
              {activeTab === 'market' && <NFTMarket />}
            </div>
          </div>
        )}
      </main>

      <footer className="footer footer-center py-3 bg-base-100 border-t border-base-300 text-base-content/60 text-xs">
        <a
          href="https://rainbow.me"
          rel="noopener noreferrer"
          target="_blank"
          className="link link-hover text-primary"
        >
          Powered by RainbowKit
        </a>
      </footer>
    </div>
  );
};

export default Home;

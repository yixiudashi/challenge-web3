"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
console.log('Hello from TypeScript!');
const viem_1 = require("viem");
const chains_1 = require("viem/chains");
// 本地节点 (Anvil/Hardhat) 的 chainId 是 31337，必须用 foundry 链，不能用 mainnet
const client = (0, viem_1.createPublicClient)({
    chain: chains_1.foundry,
    transport: (0, viem_1.webSocket)('ws://127.0.0.1:54083'),
    pollingInterval: 1_000, // 1 秒轮询，避免默认间隔过长
});
// 仅包含需要监听的三个事件的 ABI（当前 NFTMarket.json 是测试合约 ABI，没有这些事件）
const NFTMarketEventsABI = [
    {
        type: 'event',
        name: 'ListingCreated',
        inputs: [
            { name: 'nftContract', type: 'address', indexed: true },
            { name: 'tokenId', type: 'uint256', indexed: true },
            { name: 'token', type: 'address', indexed: true },
            { name: 'price', type: 'uint256', indexed: false },
        ],
    },
    {
        type: 'event',
        name: 'ListingCancelled',
        inputs: [
            { name: 'nftContract', type: 'address', indexed: true },
            { name: 'tokenId', type: 'uint256', indexed: true },
        ],
    },
    {
        type: 'event',
        name: 'NFTBought',
        inputs: [
            { name: 'nftContract', type: 'address', indexed: true },
            { name: 'tokenId', type: 'uint256', indexed: true },
            { name: 'token', type: 'address', indexed: true },
            { name: 'buyer', type: 'address', indexed: false },
            { name: 'seller', type: 'address', indexed: false },
        ],
    },
];
const MARKET_ADDRESS = '0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0';
async function main() {
    // 1. 启动时检查连接并拉取历史日志（诊断：该地址是否曾有过事件）
    try {
        const blockNumber = await client.getBlockNumber();
        console.log('已连接本地节点，当前区块:', blockNumber.toString());
        // 只查最近 100 个区块
        const maxRange = 100n;
        const fromBlock = blockNumber > maxRange ? blockNumber - maxRange : 0n;
        const logs = await client.getLogs({
            address: MARKET_ADDRESS,
            fromBlock,
            toBlock: blockNumber,
        });
        console.log(`近期日志数 (block ${fromBlock} ~ ${blockNumber}):`, logs.length);
        if (logs.length > 0) {
            console.log('最近一条:', logs[logs.length - 1]);
        }
    }
    catch (e) {
        console.error('连接或拉取日志失败，请先启动 Anvil/Hardhat (anvil 或 npx hardhat node):', e);
        process.exit(1);
    }
    // 2. 用 getLogs 手动轮询新区块（不依赖 eth_newFilter，更稳）
    // let lastBlock = await client.getBlockNumber()
    // setInterval(async () => {
    //   try {
    //     const current = await client.getBlockNumber()
    //     if (current <= lastBlock) return
    //     const logs = await client.getLogs({
    //       address: MARKET_ADDRESS,
    //       fromBlock: lastBlock + 1n,
    //       toBlock: current,
    //     })
    //     lastBlock = current
    //     if (logs.length > 0) {
    //       for (const log of logs) {
    //         console.log('收到事件:', log.topics[0], log)
    //       }
    //     }
    //   } catch (err) {
    //     console.error('轮询 getLogs 出错:', err)
    //   }
    // }, 1_000)
    // 3. 保留 watchEvent（若节点支持 filter 会用它，否则 viem 内部会走 getLogs）
    client.watchEvent({
        address: MARKET_ADDRESS,
        pollingInterval: 1_000,
        onError: (error) => {
            console.error('watchEvent error:', error);
        },
        onLogs(logs) {
            console.log('watchEvent 收到:', logs.length, '条');
        },
    });
    client.watchContractEvent({
        address: MARKET_ADDRESS,
        abi: NFTMarketEventsABI,
        eventName: 'ListingCreated',
        pollingInterval: 1_000,
        onLogs(logs) {
            console.log('ListingCreated:', logs);
        },
        onError(err) {
            console.error('watchContractEvent error:', err);
        },
    });
    client.watchContractEvent({
        address: MARKET_ADDRESS,
        abi: NFTMarketEventsABI,
        eventName: 'ListingCancelled',
        pollingInterval: 1_000,
        onLogs(logs) {
            console.log('ListingCancelled:', logs);
        },
    });
    client.watchContractEvent({
        address: MARKET_ADDRESS,
        abi: NFTMarketEventsABI,
        eventName: 'NFTBought',
        pollingInterval: 1_000,
        onLogs(logs) {
            console.log('NFTBought:', logs);
        },
    });
    console.log('监听中，请在链上触发 list/cancel/buy 操作…');
}
main();
//# sourceMappingURL=index.js.map
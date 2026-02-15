import type sqlite3 from 'sqlite3';
import { createPublicClient, http, getContract } from 'viem';
import { mainnet } from 'viem/chains';
import tokenAbi from './Token.json';

const RPC_URL = process.env.RPC_URL ?? 'http://127.0.0.1:8545';
const CONTRACT_ADDRESS = '0xFEe95AF69065841D32E37EdE874F787f2a235d93' as const;
const CHUNK_SIZE = 2000n;

const client = createPublicClient({
  chain: mainnet,
  transport: http(RPC_URL),
});

export async function fetchAndSaveTransferHistory(db: sqlite3.Database): Promise<void> {
  const run = (sql: string, params: unknown[]) =>
    new Promise<void>((resolve, reject) => {
      db.run(sql, params, (err) => (err ? reject(err) : resolve()));
    });

  const contract = getContract({
    address: CONTRACT_ADDRESS,
    abi: tokenAbi.abi,
    client,
  });
  const toBlock = await client.getBlockNumber();
  const fromBlock = toBlock - BigInt(10000);
  console.log('block', toBlock, 'range', fromBlock, '-', toBlock);

  const allEvents: Awaited<ReturnType<typeof contract.getEvents.Transfer>> = [];
  for (let from = fromBlock; from <= toBlock; from += CHUNK_SIZE) {
    const to = from + CHUNK_SIZE - 1n > toBlock ? toBlock : from + CHUNK_SIZE - 1n;
    const events = await contract.getEvents.Transfer(undefined, {
      fromBlock: from,
      toBlock: to,
    });
    allEvents.push(...events);
  }
  console.log('events count', allEvents.length);

  for (const event of allEvents) {
    const { from, to, value } = (event as unknown as { args: { from: string; to: string; value: bigint } }).args;
    await run(
      'INSERT OR IGNORE INTO transfers (from_address, to_address, value, tx_hash, block_number, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
      [from, to, String(value), event.transactionHash, Number(event.blockNumber), event.blockTimestamp != null ? Number(event.blockTimestamp) : null],
    );
  }
}
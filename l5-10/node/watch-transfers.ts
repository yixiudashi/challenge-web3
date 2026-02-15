import type sqlite3 from 'sqlite3';
import { createPublicClient, http, getContract } from 'viem';
import { mainnet } from 'viem/chains';
import tokenAbi from './Token.json';

const RPC_URL = process.env.RPC_URL ?? 'http://127.0.0.1:8545';
const CONTRACT_ADDRESS = '0xFEe95AF69065841D32E37EdE874F787f2a235d93' as const;

const client = createPublicClient({
  chain: mainnet,
  transport: http(RPC_URL),
});

type TransferLog = {
  args: { from: string; to: string; value: bigint };
  transactionHash: string;
  blockNumber: bigint;
  blockTimestamp?: bigint;
};

function saveTransfer(
  run: (sql: string, params: unknown[]) => Promise<void>,
  log: TransferLog,
): Promise<void> {
  const { from, to, value } = log.args;
  return run(
    'INSERT OR IGNORE INTO transfers (from_address, to_address, value, tx_hash, block_number, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
    [
      from,
      to,
      String(value),
      log.transactionHash,
      Number(log.blockNumber),
      log.blockTimestamp != null ? Number(log.blockTimestamp) : null,
    ],
  );
}

/** 监听合约 Transfer 事件并写入数据库 */
export function watchTransferEvents(db: sqlite3.Database): void {
  const run = (sql: string, params: unknown[]) =>
    new Promise<void>((resolve, reject) => {
      db.run(sql, params, (err) => (err ? reject(err) : resolve()));
    });

  const contract = getContract({
    address: CONTRACT_ADDRESS,
    abi: tokenAbi.abi,
    client,
  });

  contract.watchEvent.Transfer(
    {},
    {
      onLogs: (logs) => {
        for (const log of logs) {
          saveTransfer(run, log as unknown as TransferLog).catch((err) =>
            console.error('watch save transfer:', err),
          );
        }
      },
    },
  );

  console.log('watching Transfer events for', CONTRACT_ADDRESS);
}

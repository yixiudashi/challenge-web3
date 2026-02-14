#!/usr/bin/env node

import { program } from 'commander';
import * as fs from 'node:fs';
import { ethers } from 'ethers';
import inquirer from '@inquirer/prompts';
import ERC20Output from './contract-json/MToken.json';

interface GlobalOptions {
  debug?: boolean;
  config?: string;
}

interface HelloOptions {
  exclaim?: boolean;
}

interface RunOptions {
  silent?: boolean;
}

interface ListOptions {
  all?: boolean;
  json?: boolean;
}

interface Wallet {
  name: string;
  address: string;
  privateKey: string;
}

interface ChainInfo {
  chainId: number;
  name: string;
  rpcUrl: string;
}

interface Storage {
  networkList: ChainInfo[];
  currentNetwork: ChainInfo | undefined;
  walletList: Wallet[];
  currentWallet: Wallet | undefined;
}


const STORAGE_PATH = 'storage.json';

function loadStorage(): Storage {
  const defaultStorage: Storage = {
    networkList: [],
    currentNetwork: undefined,
    walletList: [],
    currentWallet: undefined,
  };
  try {
    if (fs.existsSync(STORAGE_PATH)) {
      return JSON.parse(fs.readFileSync(STORAGE_PATH, 'utf8')) as Storage;
    }
  } catch (error) {
    console.error('Error loading storage:', error);
  }
  return defaultStorage;
}

let storage: Storage = loadStorage();

function getProvider(): ethers.JsonRpcProvider {
  if (!storage.currentNetwork) {
    process.exitCode = 1;
    throw new Error('请先使用 connect <network> 连接网络');
  }
  return new ethers.JsonRpcProvider(storage.currentNetwork.rpcUrl);
}

const selectWallet = async (): Promise<Wallet> => {
  if (storage.walletList.length === 0) {
    console.error('暂无钱包，请先 create-wallet 创建');
    throw new Error('暂无钱包，请先 create-wallet 创建');
  }
  return await inquirer.select({
    message: '选择钱包',
    choices: storage.walletList.map((w) => ({ name: `${w.name} (${w.address})`, value: w })),
    default: storage.walletList.find((w) => w.address === storage.currentWallet?.address),
  });
};

const TIMEOUT_SENTINEL = Symbol('WaitForTxTimeout');

const CONTRACT_ERROR_MAP = ERC20Output.abi.filter((item) => item.type === 'error')

/** 用合约 ABI 解析 revert data，得到可读错误信息；若无法解析则返回原始 message */
function formatContractError(error: unknown, contractInterface?: ethers.Interface): string {
  const err = error as { code?: string; data?: string; shortMessage?: string; message?: string };
  const data = err?.data;
  if (contractInterface && data && typeof data === 'string' && data.length >= 10) {
    try {
      const parsed = contractInterface.parseError(data);
      if (parsed) {
        const args = parsed.args as unknown[];
        const argNames = parsed.fragment.inputs.map((i) => i.name);
        const fmt = (v: unknown) =>
          typeof v === 'bigint' && v > 1e15 ? `${ethers.formatEther(v)} ETH` : String(v);
        const contractError = CONTRACT_ERROR_MAP.find((item) => item.name === parsed.name);
        if (contractError) {
          return JSON.stringify({
            name: contractError.name,
            ... contractError.inputs.reduce((acc, item, index) => {
              acc[item.name] = fmt(args[index]);
              return acc;
            }, {} as Record<string, string>),
          }, null, 2);
        }
        const parts = [parsed.name];
        argNames.forEach((name, i) => parts.push(`${name}=${fmt(args[i])}`));
        return parts.join(' · ');
      }
    } catch {
      return err?.shortMessage ?? err?.message ?? String(error);
      // 解析失败则用下面的默认输出
    }
  }
  return err?.shortMessage ?? err?.message ?? String(error);
}

/** 等待交易确认，带超时。上链 revert 时抛出 ethers 的原始错误（含 revert 原因）；超时后根据链上状态给出准确诊断。 */
const waitForTx = async (tx: ethers.TransactionResponse, timeoutMs = 120_000) => {
  try {
    const receipt = await Promise.race([
      tx.wait(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(TIMEOUT_SENTINEL), timeoutMs)
      ),
    ]);
    return receipt;
  } catch (e) {
    if (e === TIMEOUT_SENTINEL) {
      const provider = getProvider();
      const [receipt, pendingTx] = await Promise.all([
        provider.getTransactionReceipt(tx.hash),
        provider.getTransaction(tx.hash),
      ]);
      let msg = `等待确认超时（${timeoutMs / 1000} 秒）。Hash: ${tx.hash}\n`;
      if (receipt) {
        if (receipt.status === 0) {
          msg += '交易已上链但执行失败 (revert)，请在区块浏览器查看详情。';
        } else {
          msg += '交易已确认。';
        }
      } else if (pendingTx) {
        msg += '交易仍在 pending，未被打包（可能 gas 不足或网络拥堵）。';
      } else {
        msg += '链上未查到该交易，可能已被节点丢弃（如 gas 不足、nonce 错误等）。';
      }
      throw new Error(msg);
    }
    throw e;
  }
};

const txSign = async (wallet: Wallet, request: ethers.TransactionRequest) => {
  const provider = getProvider();
  const ethWallet = new ethers.Wallet(wallet.privateKey, provider);
  const nonce = await provider.getTransactionCount(ethWallet.address);
  const feeData = await provider.getFeeData();

  // 有 data 的是合约调用（如 ERC20 transfer），需要估算 gas；纯 ETH 转账 21000 即可
  let gasLimit: bigint;
  if (request.gasLimit != null) {
    gasLimit = BigInt(request.gasLimit);
  } else if (request.data) {
    const estimated = await provider.estimateGas({
      ...request,
      chainId: storage.currentNetwork?.chainId,
      from: ethWallet.address,
    });
    gasLimit = (estimated * 120n) / 100n; // 20% 缓冲
  } else {
    gasLimit = 21000n;
  }

  // 部分网络不返回 EIP-1559 的 maxFeePerGas，若缺失则用 legacy 交易（只设 gasPrice）
  const useEip1559 =
    feeData.maxFeePerGas != null &&
    feeData.maxFeePerGas > 0n &&
    feeData.maxPriorityFeePerGas != null &&
    feeData.maxPriorityFeePerGas <= feeData.maxFeePerGas;

  const txRequest: ethers.TransactionRequest = {
    ...request,
    chainId: storage.currentNetwork?.chainId,
    nonce,
    gasLimit,
  };
  if (useEip1559) {
    txRequest.type = 2;
    txRequest.maxFeePerGas = feeData.maxFeePerGas;
    txRequest.maxPriorityFeePerGas = feeData.maxPriorityFeePerGas ?? feeData.maxFeePerGas;
  } else {
    txRequest.gasPrice = feeData.gasPrice ?? undefined;
  }

  const signedTx = await ethWallet.signTransaction(txRequest);


  return signedTx;
};

const ERC20_ABI = ERC20Output.abi;

program
  .name('l5-3')
  .description('Ethereum wallet manager')
  .version('1.0.0');

program
  .option('-d, --debug', '输出调试信息')
  .option('-c, --config <path>', '指定配置文件路径')
  .hook('preAction', (thisCommand) => {
    const opts = thisCommand.opts() as GlobalOptions;
    if (opts.debug) {
      console.log('[*] Debug 模式已开启');
    }
  });

program
  .command('connect')
  .description('连接到以太坊网络')
  .action(async () => {
    const name = await inquirer.input({
      message: '输入网络名称',
      default: 'anvil',
    });
    const chainId = await inquirer.input({
      message: '输入链 ID',
      default: '1000',
    });
    const rpcUrl = await inquirer.input({
      message: '输入 RPC URL',
      default: 'http://127.0.0.1:8545',
    });

    // 验证网络
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const block = await provider.getBlockNumber();
    console.log(`Block number: ${block}`);

    storage.currentNetwork = {
      chainId: parseInt(chainId),
      name: name,
      rpcUrl: rpcUrl,
    };
    storage.networkList.push(storage.currentNetwork);
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(storage, null, 2));
  });

program
  .command('create-wallet')
  .description('创建钱包')
  .action(async () => {
    const name = await inquirer.input({
      message: '输入钱包名称',
    });
    console.log('name:', name);
    const wallet = ethers.Wallet.createRandom();
    console.log(`Wallet created: ${wallet.address}`);
    storage.walletList.push({
      name: name,
      address: wallet.address,
      privateKey: wallet.privateKey,
    });
    storage.currentWallet = storage.walletList[storage.walletList.length - 1];
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(storage, null, 2));
  });

// 通过私钥添加钱包
program
  .command('add-wallet')
  .description('通过私钥添加钱包')
  .action(async () => {
    const privateKey = await inquirer.password({
      message: '输入私钥',
      mask: '*',
    });
    const name = await inquirer.input({
      message: '输入钱包名称',
    });
    const wallet = new ethers.Wallet(privateKey);
    console.log(`Wallet created: ${wallet.address}`);
    storage.walletList.push({
      name,
      address: wallet.address,
      privateKey: privateKey,
    });
    storage.currentWallet = storage.walletList[storage.walletList.length - 1];
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(storage, null, 2));
  });

program
  .command('switch-wallet')
  .description('切换默认钱包')
  .action(async () => {
    if (storage.walletList.length === 0) {
      console.error('暂无钱包，请先 create-wallet 创建');
      return;
    }
    const result = await selectWallet();
    storage.currentWallet = result
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(storage, null, 2));
    console.log('已切换默认钱包:', `${result.name} (${result.address})`);
  });

program
  .command('get-balance')
  .description('获取钱包余额')
  .action(async () => {
    const provider = getProvider();
    const wallet = await selectWallet();
    const balance = await provider.getBalance(wallet.address);
    console.log(`Balance(${wallet.name} (${wallet.address})): ${ethers.formatEther(balance)} ETH`);
  });

// ETH 转账
program
  .command('transfer')
  .description('转账')
  .action(async () => {
    const wallet = await selectWallet();
    const toAddress = await inquirer.input({
      message: '输入转账地址',
      default: '0xe7240e969a2fF71986606E0fCaA4572c0f6AE921',
    });
    const amount = await inquirer.input({
      message: '输入转账金额',
      default: '0.1',
    });

    const signedTx = await txSign(wallet, {
      to: toAddress,
      value: ethers.parseEther(amount),
    });

    const provider = getProvider();
    const tx = await provider.broadcastTransaction(signedTx);
    console.log(`Transaction sent: ${tx.hash}`);

    await waitForTx(tx);
    console.log('✅ Confirmed!');
  });

// 操作 ERC20 合约
program
  .command('erc20')
  .description('操作 ERC20 合约')
  .action(async () => {
    const contractAddress = await inquirer.input({
      message: '输入合约地址',
      default: '0xf34df077fE67cE616074EB91326a453F8BF3Ce08',
    });
    const contract = new ethers.Contract(contractAddress, ERC20_ABI, getProvider());

    const functionDefinition = await inquirer.select({
      message: '选择函数',
      choices: ERC20_ABI.filter((item) => item.type === 'function').map((item) => ({ name: item.name, value: item })),
    });

    const params: string[] = [];
    for (const input of functionDefinition.inputs) {
      const param = await inquirer.input({
        message: input.name,
      });
      if (input.type === 'uint256' && input.name === 'value') {
        params.push(ethers.parseEther(param).toString());
      } else {
        params.push(param);
      }
    }

    // 查询函数
    if (functionDefinition.stateMutability === 'view') {
      const result = await contract[functionDefinition.name!](...params);
      console.log(`Result: ${result}`);
      return;
    }

    // 交易函数
    const wallet = await selectWallet();
    let signedTx: string;
    try {
      signedTx = await txSign(wallet, {
        to: contractAddress,
        data: contract.interface.encodeFunctionData(functionDefinition.name!, params),
        value: 0,
      });
    } catch (error) {
      const msg = formatContractError(error, contract.interface);
      console.error('Error signing transaction:', msg);
      return;
    }

    const provider = getProvider();
    const tx = await provider.broadcastTransaction(signedTx);
    console.log(`Transaction sent: ${tx.hash}`);

    await waitForTx(tx);
    console.log('✅ Confirmed!');
  });

async function main() {
  const argv = process.argv;
  const subcommand = argv[2];
  const hasSubcommand = subcommand && program.commands.some((c) => c.name() === subcommand);

  if (!hasSubcommand) {
    const choices = program.commands.map((c) => ({
      name: `${c.name()} - ${c.description()}`,
      value: c.name(),
    }));
    const command = await inquirer.select({
      message: '选择命令',
      choices: program.commands.map((c) => ({ name: `${c.name()} - ${c.description()}`, value: c.name() })),
    });
    program.parse([argv[0], argv[1], command]);
  } else {
    program.parse();
  }
}

main();

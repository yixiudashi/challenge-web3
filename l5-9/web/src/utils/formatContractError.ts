import { decodeErrorResult, formatEther, BaseError } from 'viem';
import type { Abi } from 'viem';
import { TokenABI, TokenBankABI, Permit2ABI, MNFTABI, MNFTMarketABI } from '../constants/abi';

const PREFIX = '❌';

function getErrorMessage(error: unknown): string {
  if (!error) return '';
  if (error instanceof BaseError) return error.shortMessage || error.message || '';
  if (error instanceof Error) return error.message || error.toString();
  return String(error);
}

function extractErrorData(error: unknown): `0x${string}` | null {
  // Walk cause chain for data (viem nests causes)
  let obj: unknown = error;
  while (obj && typeof obj === 'object' && 'cause' in obj) {
    const cause = (obj as { cause?: unknown }).cause;
    if (cause && typeof cause === 'object' && 'data' in cause) {
      const data = (cause as { data?: unknown }).data;
      if (typeof data === 'string' && data.startsWith('0x') && data.length > 10) {
        return data as `0x${string}`;
      }
    }
    obj = cause;
  }
  const msg = getErrorMessage(error);
  const m = msg.match(/custom error (0x[a-fA-F0-9]{8}):\s*([a-fA-F0-9\s]*)/i);
  if (m) {
    return `0x${m[1].slice(2)}${m[2].replace(/\s/g, '')}` as `0x${string}`;
  }
  const m2 = msg.match(/custom error 0x([a-fA-F0-9]{8})(?::\s*([a-fA-F0-9]+))?/i);
  if (m2) {
    const selector = `0x${m2[1]}`;
    const data = m2[2]
      ? (m2[2].startsWith(m2[1]) ? `0x${m2[2]}` : `${selector}${m2[2]}`)
      : selector;
    return data as `0x${string}`;
  }
  return null;
}

function tryDecode(data: `0x${string}`, abi: Abi): { errorName: string; args?: readonly unknown[] } | null {
  try {
    const decoded = decodeErrorResult({ abi, data });
    return { errorName: decoded.errorName, args: decoded.args };
  } catch {
    return null;
  }
}

function formatERC20(decoded: { errorName: string; args?: readonly unknown[] }): string | null {
  if (decoded.errorName === 'ERC20InsufficientBalance' && decoded.args) {
    const [, balance, needed] = decoded.args as [string, bigint, bigint];
    return `${PREFIX} 余额不足！当前: ${formatEther(balance)}，需要: ${formatEther(needed)}`;
  }
  if (decoded.errorName === 'ERC20InsufficientAllowance' && decoded.args) {
    const [, allowance, needed] = decoded.args as [string, bigint, bigint];
    return `${PREFIX} 授权额度不足！当前: ${formatEther(allowance)}，需要: ${formatEther(needed)}`;
  }
  if (decoded.errorName?.includes('InsufficientBalance')) return `${PREFIX} 余额不足`;
  if (decoded.errorName?.includes('InsufficientAllowance')) return `${PREFIX} 授权额度不足`;
  if (decoded.errorName?.includes('InvalidReceiver')) return `${PREFIX} 无效的接收地址`;
  if (decoded.errorName?.includes('InvalidSender')) return `${PREFIX} 无效的发送地址`;
  if (decoded.errorName?.includes('InvalidSpender')) return `${PREFIX} 无效的授权地址`;
  if (decoded.errorName?.includes('InvalidApprover')) return `${PREFIX} 无效的授权者地址`;
  return null;
}

function formatTokenBank(data: `0x${string}`, decoded: { errorName: string }): string | null {
  if (data.length === 10 && data.toLowerCase() === '0x05545ce5') {
    return `${PREFIX} Bank 余额不足，无法完成取款`;
  }
  if (decoded.errorName === 'TokenBank__InsufficientBalance') return `${PREFIX} Bank 余额不足，无法完成取款`;
  if (decoded.errorName?.includes('InsufficientBalance')) return `${PREFIX} 余额不足`;
  if (decoded.errorName?.includes('InsufficientAllowance')) return `${PREFIX} 授权额度不足`;
  if (decoded.errorName?.includes('UnauthorizedAccount')) return `${PREFIX} 未授权账户`;
  if (decoded.errorName?.includes('FailedOperation')) return `${PREFIX} 操作失败`;
  return null;
}

function formatMarket(decoded: { errorName: string }): string | null {
  if (decoded.errorName === 'MNFTMarket__ListingIsNotActive') return `${PREFIX} 该上架已失效或已被购买`;
  if (decoded.errorName === 'MNFTMarket__InsufficientBalance') return `${PREFIX} Token 余额不足，请先授权并确保余额足够`;
  if (decoded.errorName === 'MNFTMarket__NotTheSeller') return `${PREFIX} 只有卖家可以下架`;
  if (decoded.errorName === 'SafeERC20FailedOperation') return `${PREFIX} Token 扣款失败，请检查授权与余额`;
  return null;
}

function formatPermit2(decoded: { errorName: string; args?: readonly unknown[] }): string | null {
  if (decoded.errorName === 'AllowanceExpired') return `${PREFIX} Permit2 授权已过期`;
  if (decoded.errorName === 'SignatureExpired' && decoded.args) {
    return `${PREFIX} Permit 签名已过期，请重新签名`;
  }
  if (decoded.errorName === 'InvalidSignature') return `${PREFIX} Permit 签名无效`;
  if (decoded.errorName === 'InvalidContractSignature') return `${PREFIX} Permit 合约签名无效`;
  if (decoded.errorName === 'InvalidSignatureLength') return `${PREFIX} Permit 签名长度无效`;
  if (decoded.errorName === 'InvalidNonce') return `${PREFIX} Permit nonce 已使用或无效，请重新签名`;
  if (decoded.errorName === 'InvalidSigner') return `${PREFIX} Permit 签名者与发起者不匹配`;
  if (decoded.errorName === 'InsufficientAllowance' && decoded.args) {
    const [amount] = decoded.args as [bigint];
    return `${PREFIX} Permit2 授权额度不足，需要: ${formatEther(amount)}。请先对 Permit2 授权 Token`;
  }
  if (decoded.errorName === 'InvalidAmount' && decoded.args) {
    const [maxAmount] = decoded.args as [bigint];
    return `${PREFIX} 金额超出 Permit2 允许的最大值 ${formatEther(maxAmount)}`;
  }
  if (decoded.errorName === 'ExcessiveInvalidation') return `${PREFIX} Permit2 无效化次数过多`;
  if (decoded.errorName === 'LengthMismatch') return `${PREFIX} Permit2 参数长度不匹配`;
  return null;
}

function formatMarketERC20(decoded: { errorName: string; args?: readonly unknown[] }): string | null {
  if (decoded.errorName === 'ERC20InsufficientAllowance' && decoded.args) {
    const [, allowance, needed] = decoded.args as [string, bigint, bigint];
    return `${PREFIX} 授权不足：当前 ${formatEther(allowance)}，需要 ${formatEther(needed)}。请先点击「授权 Token 给市场」`;
  }
  if (decoded.errorName === 'ERC20InsufficientBalance' && decoded.args) {
    const [, balance, needed] = decoded.args as [string, bigint, bigint];
    return `${PREFIX} 余额不足：当前 ${formatEther(balance)}，需要 ${formatEther(needed)}`;
  }
  if (decoded.errorName?.includes('InsufficientAllowance')) return `${PREFIX} 授权不足，请先点击「授权 Token 给市场」`;
  if (decoded.errorName?.includes('InsufficientBalance')) return `${PREFIX} Token 余额不足`;
  return null;
}

function tryFormatDecodedData(data: `0x${string}`): string | null {
  const withToken = tryDecode(data, TokenABI as Abi);
  if (withToken) {
    const msg = formatERC20(withToken);
    if (msg) return msg;
  }

  const withPermit2 = tryDecode(data, Permit2ABI as Abi);
  if (withPermit2) {
    const msg = formatPermit2(withPermit2);
    if (msg) return msg;
  }

  const withBank = tryDecode(data, TokenBankABI as Abi);
  if (withBank) {
    const msg = formatTokenBank(data, withBank);
    if (msg) return msg;
  }

  const withNft = tryDecode(data, MNFTABI as Abi);
  if (withNft) {
    const msg = formatMarketERC20(withNft);
    if (msg) return msg;
  }

  const withMarket = tryDecode(data, MNFTMarketABI as Abi);
  if (withMarket) {
    const msg = formatMarket(withMarket);
    if (msg) return msg;
  }

  if (withToken) return `${PREFIX} 合约错误: ${withToken.errorName}`;
  if (withPermit2) return `${PREFIX} Permit2 错误: ${withPermit2.errorName}`;
  if (withBank) return `${PREFIX} 合约错误: ${withBank.errorName}`;
  if (withMarket) return `${PREFIX} ${withMarket.errorName}`;
  return null;
}

const CONTEXT_FALLBACKS: Record<string, string> = {
  buy: `${PREFIX} 购买失败：请先授权 Token 给市场并确保余额足够，或确认该上架仍有效`,
  list: `${PREFIX} 上架失败，请检查是否已授权市场转移该 NFT`,
  cancel: `${PREFIX} 下架失败，请确认您是卖家且上架仍有效`,
  approve: `${PREFIX} 授权失败`,
  transfer: `${PREFIX} 转账失败，请检查余额或地址`,
  bank: `${PREFIX} 操作失败，请检查余额或授权额度`,
  Permit2: `${PREFIX} Permit2 操作失败，请检查授权与签名`,
};

/** 当检测到 execution reverted 但无法解析具体原因时，使用更详细的兜底文案 */
const REVERT_SPECIFIC_FALLBACKS: Record<string, string> = {
  buy: `${PREFIX} 交易失败，可能原因：① Token 余额不足 ② 未授权市场转移 Token ③ 该上架已失效`,
  list: `${PREFIX} 上架失败，请确认已授权市场转移该 NFT`,
  bank: `${PREFIX} 存入失败，请先点击「授权 Permit2」按钮，或检查：① Token 余额 ② Permit 签名是否有效`,
  transfer: `${PREFIX} 转账失败，请检查余额是否足够、接收地址是否正确`,
  Permit2: `${PREFIX} Permit2 失败，请先点击「授权 Permit2」按钮，或检查签名是否有效`,
  approve: `${PREFIX} 授权失败，请检查 Token 余额或重试`,
};

export type ContractErrorContext = keyof typeof CONTEXT_FALLBACKS;

/**
 * 将合约/钱包错误格式化为用户可读的中文提示。
 * @param error 原始错误（来自 writeContract、waitForTransactionReceipt 等）
 * @param options.context 场景，用于在无法解析时返回对应兜底文案
 * @param options.contextFallback 自定义兜底文案，优先于 context 映射
 */
export function formatContractError(
  error: unknown,
  options?: { context?: ContractErrorContext; contextFallback?: string }
): string {
  console.log('error', error);
  debugger;
  if (!error) return '';

  const msg = getErrorMessage(error);
  const msgLower = msg.toLowerCase();

  if (msgLower.includes('user rejected') || msgLower.includes('user denied') || msgLower.includes('user cancelled')) {
    return `${PREFIX} 您已取消交易签名`;
  }

  const errorData = extractErrorData(error);
  if (errorData) {
    const formatted = tryFormatDecodedData(errorData);
    if (formatted) return formatted;
  }

  if (msgLower.includes('insufficient balance') || msgLower.includes('balance too low') || msgLower.includes('exceeds balance') || msgLower.includes('transfer amount exceeds balance')) {
    return `${PREFIX} 余额不足，无法完成操作`;
  }
  if (msgLower.includes('network') || msgLower.includes('connection') || msgLower.includes('fetch')) {
    return `${PREFIX} 网络连接错误，请检查网络后重试`;
  }
  if (msgLower.includes('timeout')) {
    return `${PREFIX} 请求超时，请重试`;
  }

  const isExecutionReverted =
    msgLower.includes('execution reverted') || msgLower.includes('unknown reason') || msgLower.includes('reverted');

  if (options?.contextFallback) return options.contextFallback;
  if (options?.context) {
    if (isExecutionReverted && REVERT_SPECIFIC_FALLBACKS[options.context]) {
      return REVERT_SPECIFIC_FALLBACKS[options.context];
    }
    if (CONTEXT_FALLBACKS[options.context]) return CONTEXT_FALLBACKS[options.context];
  }

  const raw = msg || '操作失败';
  return `${PREFIX} ${raw.length > 100 ? raw.substring(0, 100) + '...' : raw}`;
}

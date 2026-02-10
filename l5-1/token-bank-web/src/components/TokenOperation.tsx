import { useEffect, useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useConnection } from 'wagmi';
import { formatEther, parseEther, isAddress, decodeErrorResult, BaseError } from 'viem';
import { TokenABI } from '../constants/abi';
import { TokenAddress } from '../constants/addresses';

export const TokenOperation = () => {
  const { address } = useConnection();
  const { data: tokenBalance, refetch: refetchTokenBalance } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { mutate, data: hash, isPending, error } = useWriteContract();
  const { isSuccess, isError: isReceiptError, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const [amount, setAmount] = useState('');
  const [to, setTo] = useState('0x8838E134251Fc0DEDD81a6AC845072a831248b4b');
  const [transactionError, setTransactionError] = useState<string | null>(null);

  const handleTransfer = () => {
    // 清除之前的错误
    setTransactionError(null);
    
    if (!to || !amount || !isAddress(to)) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;

    mutate({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'transfer',
      args: [to as `0x${string}`, parseEther(amount)]
    });
  };

  const handleApprove = () => {
    // 清除之前的错误
    setTransactionError(null);
    
    if (!to || !amount || !isAddress(to)) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;

    mutate({
      abi: TokenABI,
      address: TokenAddress,
      functionName: 'approve',
      args: [to as `0x${string}`, parseEther(amount)]
    });
  };

  const canTransfer = to && amount && isAddress(to) && parseFloat(amount) > 0 && !isPending;
  const canApprove = to && amount && isAddress(to) && parseFloat(amount) > 0 && !isPending;

  // 解析合约错误并返回友好消息
  const parseContractError = (errorData: `0x${string}`): string | null => {
    try {
      const decoded = decodeErrorResult({
        abi: TokenABI,
        data: errorData,
      });

      // 处理余额不足错误
      if (decoded.errorName === 'ERC20InsufficientBalance' && decoded.args) {
        const [, balance, needed] = decoded.args as [string, bigint, bigint];
        return `❌ 余额不足！当前余额: ${formatEther(balance)}，需要: ${formatEther(needed)}`;
      }

      // 处理授权不足错误
      if (decoded.errorName === 'ERC20InsufficientAllowance' && decoded.args) {
        const [, allowance, needed] = decoded.args as [string, bigint, bigint];
        return `❌ 授权额度不足！当前授权: ${formatEther(allowance)}，需要: ${formatEther(needed)}`;
      }

      // 根据错误名称生成友好消息
      const errorName = decoded.errorName;
      if (errorName.includes('InsufficientBalance')) return '❌ 余额不足';
      if (errorName.includes('InsufficientAllowance')) return '❌ 授权额度不足';
      if (errorName.includes('InvalidReceiver')) return '❌ 无效的接收地址';
      if (errorName.includes('InvalidSender')) return '❌ 无效的发送地址';
      if (errorName.includes('InvalidSpender')) return '❌ 无效的授权地址';
      if (errorName.includes('InvalidApprover')) return '❌ 无效的授权者地址';
      
      return `❌ 合约错误: ${errorName}`;
    } catch {
      return null;
    }
  };

  // 友好的错误信息处理
  const getFriendlyError = (error: unknown): string => {
    if (!error) return '';

    const errorMessage = 
      error instanceof BaseError 
        ? (error.shortMessage || error.message || '')
        : error instanceof Error 
        ? (error.message || error.toString())
        : String(error);
    
    const errorMessageLower = errorMessage.toLowerCase();

    // 用户拒绝交易
    if (errorMessageLower.includes('user rejected') || 
        errorMessageLower.includes('user denied') ||
        errorMessageLower.includes('user cancelled')) {
      return '❌ 您已取消交易签名';
    }

    // 尝试从错误消息中提取自定义错误数据
    const customErrorMatch = errorMessage.match(/custom error 0x([a-fA-F0-9]{8}):\s*([a-fA-F0-9]+)/i);
    if (customErrorMatch) {
      const errorSelector = `0x${customErrorMatch[1]}`;
      const errorData = customErrorMatch[2].startsWith(customErrorMatch[1])
        ? `0x${customErrorMatch[2]}`
        : `${errorSelector}${customErrorMatch[2]}`;
      
      const parsed = parseContractError(errorData as `0x${string}`);
      if (parsed) return parsed;
    }

    // 尝试从 cause.data 解析错误
    if (error instanceof BaseError) {
      const cause = error.cause as any;
      if (cause?.data) {
        const parsed = parseContractError(cause.data as `0x${string}`);
        if (parsed) return parsed;
      }
    }

    // 检查余额不足相关的错误消息
    if (errorMessageLower.includes('insufficient balance') ||
        errorMessageLower.includes('balance too low') ||
        errorMessageLower.includes('exceeds balance') ||
        errorMessageLower.includes('transfer amount exceeds balance')) {
      return '❌ 余额不足，无法完成转账';
    }

    // 网络相关错误
    if (errorMessageLower.includes('network') || 
        errorMessageLower.includes('connection') ||
        errorMessageLower.includes('fetch')) {
      return '❌ 网络连接错误，请检查网络后重试';
    }

    // 超时错误
    if (errorMessageLower.includes('timeout')) {
      return '❌ 请求超时，请重试';
    }

    // 返回简短错误信息
    return `❌ ${errorMessage.length > 100 ? errorMessage.substring(0, 100) + '...' : errorMessage || '操作失败'}`;
  };

  useEffect(() => {
    if (hash) {
      refetchTokenBalance();
    }
  }, [hash, refetchTokenBalance]);

  // 检查交易收据状态
  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        setTransactionError('❌ 交易失败：余额不足或合约执行被回退');
      } else {
        setTransactionError(null);
      }
    }
  }, [receipt]);

  // 交易成功时清除错误并重置金额
  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setAmount('');
    }
  }, [isSuccess]);

  return (
    <div className="w-full p-8 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl flex flex-col gap-6 md:p-6">
      <h2 className="text-xl font-bold">转账/授权</h2>

      <div className="p-4 rounded-xl bg-gray-50 border">
        <div className="text-sm text-gray-600">Token Balance</div>
        <div className="text-2xl font-bold font-mono">
          {tokenBalance ? formatEther(tokenBalance as bigint) : '0'}
        </div>
      </div>

      <div className="space-y-4">
        <input
          type="text"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="接收地址 0x..."
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
        />

        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="转账金额"
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono text-sm"
        />

        {(error || receiptError || transactionError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {transactionError || getFriendlyError(error || receiptError)}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleTransfer}
            disabled={!canTransfer}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-primary to-secondary text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '💸 转账'}
          </button>
          <button
            onClick={handleApprove}
            disabled={!canApprove}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '🔐 授权'}
          </button>
        </div>

        {hash && <div className="text-xs font-mono text-gray-600 break-all">{isSuccess ? '✅ ' : ''}{hash}</div>}
      </div>
    </div>
  );
};

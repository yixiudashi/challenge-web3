import { useEffect, useState } from 'react';
import { useConnection, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { TokenABI, TokenBankABI } from '../constants/abi';
import { TokenAddress, TokenBankAddress } from '../constants/addresses';
import { formatEther, parseEther, decodeErrorResult, BaseError } from 'viem';

export const TokenBank = () => {
  const { address } = useConnection();
  
  // 读取 Token 授权给 TokenBank 合约的金额
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    abi: TokenABI,
    address: TokenAddress,
    functionName: 'allowance',
    args: address ? [address, TokenBankAddress] : undefined,
    query: { enabled: !!address },
  });

  // 读取用户在 Bank 合约中的余额
  const { data: bankBalance, refetch: refetchBankBalance } = useReadContract({
    abi: TokenBankABI,
    address: TokenBankAddress,
    functionName: 'balances',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [transactionError, setTransactionError] = useState<string | null>(null);
  
  const { mutate, data: hash, isPending, error } = useWriteContract();
  const { isSuccess, isError: isReceiptError, error: receiptError, data: receipt } = useWaitForTransactionReceipt({ hash });

  const handleDeposit = () => {
    setTransactionError(null);
    
    if (!depositAmount) {
      setTransactionError('❌ 请输入存入金额');
      return;
    }
    
    const num = parseFloat(depositAmount);
    if (isNaN(num) || num <= 0) {
      setTransactionError('❌ 请输入有效的金额');
      return;
    }

    mutate({
      abi: TokenBankABI,
      address: TokenBankAddress,
      functionName: 'deposit',
      args: [parseEther(depositAmount)],
    });
  };

  const handleWithdraw = () => {
    setTransactionError(null);
    
    if (!withdrawAmount) {
      setTransactionError('❌ 请输入取款金额');
      return;
    }
    
    const num = parseFloat(withdrawAmount);
    if (isNaN(num) || num <= 0) {
      setTransactionError('❌ 请输入有效的金额');
      return;
    }

    mutate({
      abi: TokenBankABI,
      address: TokenBankAddress,
      functionName: 'withdraw',
      args: [parseEther(withdrawAmount)],
    });
  };

  const canDeposit = depositAmount && parseFloat(depositAmount) > 0 && !isPending;
  const canWithdraw = withdrawAmount && parseFloat(withdrawAmount) > 0 && !isPending;

  // 解析合约错误并返回友好消息
  const parseContractError = (errorData: `0x${string}`): string | null => {
    try {
      // 如果只有选择器（8个字符），说明是无参数错误，需要特殊处理
      if (errorData.length === 10) {
        // 检查是否是 TokenBank__InsufficientBalance (0x05545ce5)
        if (errorData.toLowerCase() === '0x05545ce5') {
          return '❌ Bank 余额不足，无法完成取款';
        }
        // 可以在这里添加其他无参数错误的检查
        return null;
      }

      const decoded = decodeErrorResult({
        abi: TokenBankABI,
        data: errorData,
      });

      // 处理 TokenBank 余额不足错误
      if (decoded.errorName === 'TokenBank__InsufficientBalance') {
        return '❌ Bank 余额不足，无法完成取款';
      }

      // 根据错误名称生成友好消息
      const errorName = decoded.errorName;
      if (errorName.includes('InsufficientBalance')) return '❌ 余额不足';
      if (errorName.includes('InsufficientAllowance')) return '❌ 授权额度不足';
      if (errorName.includes('UnauthorizedAccount')) return '❌ 未授权账户';
      if (errorName.includes('FailedOperation')) return '❌ 操作失败';
      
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
    // 格式: "custom error 0x05545ce5" 或 "custom error 0x05545ce5: 0000..."
    const customErrorMatch = errorMessage.match(/custom error 0x([a-fA-F0-9]{8})(?::\s*([a-fA-F0-9]+))?/i);
    if (customErrorMatch) {
      const errorSelector = `0x${customErrorMatch[1]}`;
      // 如果有错误数据，使用它；否则只使用选择器
      const errorData = customErrorMatch[2] 
        ? (customErrorMatch[2].startsWith(customErrorMatch[1])
            ? `0x${customErrorMatch[2]}`
            : `${errorSelector}${customErrorMatch[2]}`)
        : errorSelector;
      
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
        errorMessageLower.includes('exceeds balance')) {
      return '❌ 余额不足，无法完成操作';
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

  // 交易成功后刷新余额
  useEffect(() => {
    if (hash) {
      refetchAllowance();
      refetchBankBalance();
    }
  }, [hash, refetchAllowance, refetchBankBalance]);

  // 检查交易收据状态
  useEffect(() => {
    if (receipt) {
      const status = receipt.status;
      if (status === 'reverted' || (typeof status === 'number' && status === 0)) {
        // 如果已经有错误信息，不覆盖它
        if (!transactionError) {
          setTransactionError('❌ 交易失败：请检查余额或授权额度');
        }
      } else {
        setTransactionError(null);
      }
    }
  }, [receipt, transactionError]);

  // 交易成功时清除错误并重置金额
  useEffect(() => {
    if (isSuccess) {
      setTransactionError(null);
      setDepositAmount('');
      setWithdrawAmount('');
    }
  }, [isSuccess]);

  const getError = () => {
    if (transactionError) return transactionError;
    if (error || receiptError) {
      return getFriendlyError(error || receiptError);
    }
    return null;
  };

  return (
    <div className="w-full p-8 bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl flex flex-col gap-6 md:p-6">
      <h2 className="text-xl font-bold">Token Bank</h2>

      {/* 余额信息 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-gray-50 border">
          <div className="text-sm text-gray-600">授权额度</div>
          <div className="text-2xl font-bold font-mono">
            {allowance ? formatEther(allowance as bigint) : '0'}
          </div>
          <div className="text-xs text-gray-500 mt-1">Token 授权给 Bank 的金额</div>
        </div>
        
        <div className="p-4 rounded-xl bg-gray-50 border">
          <div className="text-sm text-gray-600">Bank 余额</div>
          <div className="text-2xl font-bold font-mono">
            {bankBalance ? formatEther(bankBalance as bigint) : '0'}
          </div>
          <div className="text-xs text-gray-500 mt-1">在 Bank 中存储的金额</div>
        </div>
      </div>

      <div className="space-y-4">
        {/* 存入操作 */}
        <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100">
          <h3 className="text-lg font-semibold mb-3 text-blue-900">💰 存入</h3>
          <div className="space-y-3">
            <input
              type="number"
              value={depositAmount}
              onChange={(e) => {
                setDepositAmount(e.target.value);
                if (transactionError) setTransactionError(null);
              }}
              placeholder="存入金额"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 font-mono text-sm"
            />
            <button
              onClick={handleDeposit}
              disabled={!canDeposit}
              className="w-full px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '💰 存入'}
            </button>
          </div>
        </div>

        {/* 取款操作 */}
        <div className="p-4 rounded-xl bg-green-50/50 border border-green-100">
          <h3 className="text-lg font-semibold mb-3 text-green-900">💸 取款</h3>
          <div className="space-y-3">
            <input
              type="number"
              value={withdrawAmount}
              onChange={(e) => {
                setWithdrawAmount(e.target.value);
                if (transactionError) setTransactionError(null);
              }}
              placeholder="取款金额"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500/50 font-mono text-sm"
            />
            <button
              onClick={handleWithdraw}
              disabled={!canWithdraw}
              className="w-full px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {isPending ? '处理中...' : isSuccess ? '✅ 成功' : '💸 取款'}
            </button>
          </div>
        </div>

        {/* 错误提示 */}
        {getError() && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">
            {getError()}
          </div>
        )}

        {/* 交易哈希 */}
        {hash && (
          <div className="text-xs font-mono text-gray-600 break-all">
            {isSuccess ? '✅ ' : ''}交易哈希: {hash}
          </div>
        )}
      </div>
    </div>
  );
};

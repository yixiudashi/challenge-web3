// SPDX-License-Identifier: MIT
pragma solidity ^0.8.3;

// import '../l2-1/bank.sol';

interface IBank {
  function switchAdmin(address newAdmin) external;
  function deposit() external payable;
  function withdraw(address to, uint amount) external;
}

contract Bank {

  mapping(address => uint) public balances;
  address[] public balanceRank;

  // 存款数量前3名存款者的地址
  address[3] public top3Depositors;

  // 管理员地址
  address public admin;

  constructor() {
    admin = msg.sender;
  }

  function deposit() virtual payable public {
    balances[msg.sender] += msg.value;
    // recordTop3Depositors(msg.sender);
  }

  receive() external payable {
    deposit();
  }

  function withdraw(address to, uint amount) public {
    require(msg.sender == admin, "Only admin can withdraw");
    require(address(this).balance >= amount, "Contract has insufficient ETH");
    if (to == admin) {
      (bool success, ) = payable(admin).call{value: amount}("");
      require(success, "Transfer failed");
    } else {
      require(balances[to] >= amount, "not enough balance");
      balances[to] -= amount;
      (bool success, ) = payable(to).call{value: amount}("");
      require(success, "Transfer failed");
    }

  }

  function recordTop3Depositors(address depositor) private {
    bool isInBalanceRank = false;
    for (uint i = 0; i < balanceRank.length; i++) {
      if (balanceRank[i] == depositor) {
        isInBalanceRank = true;
        break;
      }
    }
    if (!isInBalanceRank) {
      balanceRank.push(depositor);
    }

    address[] memory newBalanceRank = balanceRank;
    if (newBalanceRank.length < 3) {
      top3Depositors[0] = newBalanceRank[0];
      top3Depositors[1] = newBalanceRank[1];
      top3Depositors[2] = newBalanceRank[2];
      return;
    }
    // 我只需要找到前3个存款者，所以不需要排序整个数组
    for (uint i = 0; i < 3; i++) {
      for (uint j = i + 1; j < newBalanceRank.length; j++) {
        if (balances[newBalanceRank[i]] < balances[newBalanceRank[j]]) {
          address temp = newBalanceRank[i];
          newBalanceRank[i] = newBalanceRank[j];
          newBalanceRank[j] = temp;
        }
      }
    }
    balanceRank = newBalanceRank;
    for (uint i = 0; i < 3; i++) {
      top3Depositors[i] = balanceRank[i];
    }
  }
}

contract BigBank is Bank {
  modifier minDeposit(uint amount) {
    require(amount >= 0.001 ether, "Minimum deposit is 0.001 ETH");
    _;
  }

  function deposit() public payable minDeposit(msg.value) override {
    super.deposit();
  }

  function switchAdmin(address newAdmin) public {
    // 允许通过合约调用，但验证原始调用者是 admin
    require(tx.origin == admin, "Only admin can switch admin");
    admin = newAdmin;
  }
}

contract Admin {
  IBank public immutable bank;

  address public owner;

  constructor(address payable _bank) {
    bank = IBank(_bank);
    owner = msg.sender;
    bank.switchAdmin(address(this));
  }

  function adminWithdraw() public {
    require(msg.sender == owner, "Only owner can withdraw");
    bank.withdraw(address(this), address(bank).balance);
  }

  receive() external payable {
  }
}
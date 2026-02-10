// SPDX-License-Identifier: MIT
pragma solidity ^0.8.3;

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

  receive() external payable {
    balances[msg.sender] += msg.value;
    recordTop3Depositors(msg.sender);
  }

  function withdraw(address to, uint amount) public {
    require(msg.sender == admin, "Only admin can withdraw");
    require(balances[to] >= amount, "not enough balance");
    require(address(this).balance >= amount, "Contract has insufficient ETH");

    balances[to] -= amount;
    (bool success, ) = payable(to).call{value: amount}("");
    require(success, "Transfer failed");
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
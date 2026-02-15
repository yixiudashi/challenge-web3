// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract TokenBank is Ownable {
    using SafeERC20 for IERC20;
    IERC20 public token;
    address public admin;
    mapping(address => uint256) public balances;

    // balance rank
    address[] public balanceRank;

    error TokenBank__InsufficientBalance();

    constructor(address _token) Ownable(msg.sender) {
        token = IERC20(_token);
        admin = msg.sender;
    }

    function deposit(uint256 amount) public {
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (balances[msg.sender] == 0) {
            balanceRank.push(msg.sender);
        }
        balances[msg.sender] += amount;
        refreshRankChain();
    }

    function depositWithPermit(address owner, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s) public {
        IERC20Permit(address(token)).permit(owner, address(this), amount, deadline, v, r, s);
        token.safeTransferFrom(owner, address(this), amount);
        if (balances[owner] == 0) {
            balanceRank.push(owner);
        }
        balances[owner] += amount;
        refreshRankChain();
    }

    function withdraw(uint256 amount) public onlyOwner {
        if (token.balanceOf(address(this)) < amount) {
            revert TokenBank__InsufficientBalance();
        }
        token.safeTransfer(msg.sender, amount);
        refreshRankChain();
    }

    function refreshRankChain() public {
        for (uint256 i = 0; i < balanceRank.length; i++) {
            for (uint256 j = i + 1; j < balanceRank.length; j++) {
                if (balances[balanceRank[i]] < balances[balanceRank[j]]) {
                    address temp = balanceRank[i];
                    balanceRank[i] = balanceRank[j];
                    balanceRank[j] = temp;
                }
            }
        }
    }
}

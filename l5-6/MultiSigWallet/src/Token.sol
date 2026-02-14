// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract Token is ERC20 {
    uint256 public number;

    constructor() ERC20("MToken", "MTK") {
        _mint(msg.sender, 10000 * 10 ** 18);
    }
}

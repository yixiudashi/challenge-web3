// SPDX-License-Identifier: MIT
// OpenZeppelin Contracts (last updated v5.5.0) (token/ERC20/ERC20.sol)

pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MToken is ERC20 {
    constructor() ERC20("MToken", "TB") {
        _mint(msg.sender, 10000 * 10 ** 18);
    }
}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

contract Token is ERC20, ERC20Permit {

    constructor() ERC20("MToken", "MTK") ERC20Permit("MToken") {
        _mint(msg.sender, 10000 * 10 ** 18);
    }

    function transferWithData(address to, uint256 amount, bytes calldata data) public returns (bool) {
        _transfer(msg.sender, to, amount);

        // 如果to是合约地址，则调用合约的tokensReceived函数
        if (to.code.length > 0) {
            // tokensReceived(address from, uint256 amount, bytes calldata data)
            (bool success, bytes memory result) = to.call(
                abi.encodeWithSignature("tokensReceived(address,uint256,bytes)", msg.sender, amount, data)
            );
            require(success, "Transfer failed");
            return abi.decode(result, (bool));
        }
        return true;
    }
}

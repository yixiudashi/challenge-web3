// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {Token} from "../src/Token.sol";
import {TokenBank} from "../src/TokenBank.sol";

contract CounterScript is Script {
    Token token;
    TokenBank tokenBank;

    function setUp() public {}

    function run() public {
        vm.startBroadcast();

        token = new Token();
        tokenBank = new TokenBank(address(token));

        vm.stopBroadcast();
    }
}

// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.17;

import "forge-std/Script.sol";
import {Token} from "../src/Token.sol";
import {TokenBank} from "../src/TokenBank.sol";
import {Permit2} from "@permit2/src/Permit2.sol";

import {MNFT} from "../src/MNFT.sol";
import {MNFTMarket} from "../src/MNFTMarket.sol";
import {LoadAccounts} from "./LoadAccounts.s.sol";

contract CounterScript is LoadAccounts {
    Permit2 permit2;
    Token token;
    TokenBank tokenBank;
    MNFT mnft;
    MNFTMarket mnftMarket;

    function setUp() public override {
        super.setUp();
    }

    function run() public {
        vm.startBroadcast(privateKeyList[0]);
        permit2 = new Permit2();
        token = new Token();
        tokenBank = new TokenBank(address(token), address(permit2));
        mnft = new MNFT();
        mnftMarket = new MNFTMarket(address(token));

        vm.stopBroadcast();

        console.log("Permit2 deployed at: ", address(permit2));
        console.log("Token deployed at: ", address(token));
        console.log("TokenBank deployed at: ", address(tokenBank));
        console.log("MNFT deployed at: ", address(mnft));
        console.log("MNFTMarket deployed at: ", address(mnftMarket));
    }
}

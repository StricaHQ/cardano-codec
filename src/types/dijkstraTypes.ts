import { CertificateType } from "../constants";
import { DRepDelegType, GovActionType, HashType, VoteType, VoterType } from "./conwayTypes";

export { CertificateType, DRepDelegType, GovActionType, HashType, VoteType, VoterType };

export type NativeScript =
  | {
      pubKeyHash: string;
    }
  | { all: Array<NativeScript> }
  | {
      any: Array<NativeScript>;
    }
  | {
      n: number;
      k: Array<NativeScript>;
    }
  | {
      invalidBefore: number;
    }
  | {
      invalidAfter: number;
    }
  | {
      requireGuard: Guard;
    };

export type HeaderBody = {
  hash: string;
  blockHeight: number;
  slot: number;
  prevHash: string | null;
  issuerVKey: string;
  vrfVKey: string;
  vrfResult: [string, string];
  bodySize: number;
  blockBodyHash: string;
  operationalCert: {
    hotVKey: string;
    sequenceNumber: number;
    kesPeriod: number;
    sigma: string;
  };
  // header_version_info: [highest_supported_major, software_tag]
  highestSupportedMajor: number;
  softwareTag: number;
  // read from a 12-element header body only; absent on a 10-element one
  containsLeiosCert?: boolean;
  ebAnnouncement?: EbAnnouncement | null;
};

export type EbAnnouncement = {
  hash: string;
  size: number;
};

export type Header = {
  kesSignature: string;
  body: HeaderBody;
};

export type TransactionInput = {
  txId: string;
  index: number;
};

export type Token = {
  policyId: string;
  assetName: string;
  amount: string;
};

enum DijkstraScriptType {
  NATIVE_SCRIPT = 0,
  PLUTUS_V1 = 1,
  PLUTUS_V2 = 2,
  PLUTUS_V3 = 3,
  PLUTUS_V4 = 4,
}
export { DijkstraScriptType as ScriptType };

export type ScriptRef = {
  type: DijkstraScriptType;
  script: NativeScript | string;
  hash: string;
};

export type TransactionOutput = {
  address: string;
  amount: string;
  tokens?: Array<Token>;
  plutusDataHash?: string;
  plutusData?: string;
  scriptRef?: ScriptRef;
};

export type Anchor = {
  url: string;
  hash: string;
};

export type Credential = {
  key: string;
  type: HashType;
};

/** A guard (body key 14, native script type 6) or a required top-level guard (body key 24). */
export type Guard = {
  type: HashType;
  hash: string;
};

export type RequiredTopLevelGuard = Guard & {
  // plutus_data as written, hex; null when the map value is nil
  datum: string | null;
};

/** Body key 25: lovelace paid straight into a reward account. */
export type DirectDeposit = {
  rewardAccount: string;
  amount: string;
};

/**
 * Body keys 26 and 27: the account's balance must lie in [lowerBound, upperBound), or equal
 * exactValue. The [lower, upper] form sets the bounds (either may be null) and leaves
 * exactValue null; the coin form sets exactValue and leaves both bounds null.
 */
export type AccountBalanceInterval = {
  rewardAccount: string;
  lowerBound: string | null;
  upperBound: string | null;
  exactValue: string | null;
};

export type StakeCredential = Credential;
export type DRepCredential = Credential;
export type CommitteeHotCredential = Credential;
export type CommitteeColdCredential = Credential;

export type DRepDeleg = {
  type: DRepDelegType;
  key: string | undefined;
};

export type StakeDelegationCertificate = {
  type: CertificateType.STAKE_DELEGATION;
  cert: {
    stakeCredential: StakeCredential;
    poolKeyHash: string;
  };
};

export type StakeRegistrationCertificate = {
  type: CertificateType.STAKE_REG;
  cert: {
    stakeCredential: StakeCredential;
    deposit: string;
  };
};

export type StakeDeRegistrationCertificate = {
  type: CertificateType.STAKE_DE_REG;
  cert: {
    stakeCredential: StakeCredential;
    deposit: string;
  };
};

export type VoteDelegationCertificate = {
  type: CertificateType.VOTE_DELEG;
  cert: {
    stakeCredential: StakeCredential;
    dRep: DRepDeleg;
  };
};

export type StakeVoteDelegationCertificate = {
  type: CertificateType.STAKE_VOTE_DELEG;
  cert: {
    stakeCredential: StakeCredential;
    poolKeyHash: string;
    dRep: DRepDeleg;
  };
};

export type StakeRegDelegationCertificate = {
  type: CertificateType.STAKE_REG_DELEG;
  cert: {
    stakeCredential: StakeCredential;
    poolKeyHash: string;
    deposit: string;
  };
};

export type VoteRegDelegationCertificate = {
  type: CertificateType.VOTE_REG_DELEG;
  cert: {
    stakeCredential: StakeCredential;
    dRep: DRepDeleg;
    deposit: string;
  };
};

export type StakeVoteRegDelegationCertificate = {
  type: CertificateType.STAKE_VOTE_REG_DELEG;
  cert: {
    stakeCredential: StakeCredential;
    poolKeyHash: string;
    dRep: DRepDeleg;
    deposit: string;
  };
};

export type CommitteeAuthHotCertificate = {
  type: CertificateType.COMMITTEE_AUTH_HOT;
  cert: {
    coldCredential: CommitteeColdCredential;
    hotCredential: CommitteeHotCredential;
  };
};

export type CommitteeResignColdCertificate = {
  type: CertificateType.COMMITTEE_RESIGN_COLD;
  cert: {
    coldCredential: CommitteeColdCredential;
    anchor: Anchor | null;
  };
};

export type DRepRegCertificate = {
  type: CertificateType.DREP_REG;
  cert: {
    dRepCredential: DRepCredential;
    deposit: string;
    anchor: Anchor | null;
  };
};

export type DRepDeRegCertificate = {
  type: CertificateType.DREP_DE_REG;
  cert: {
    dRepCredential: DRepCredential;
    deposit: string;
  };
};

export type DRepUpdateCertificate = {
  type: CertificateType.DREP_UPDATE;
  cert: {
    dRepCredential: DRepCredential;
    anchor: Anchor | null;
  };
};

export type Relay =
  | {
      port: number | null;
      ipv4: string | null;
      ipv6: string | null;
    }
  | {
      port: number | null;
      dnsName: string;
    }
  | {
      srvName: string;
    };

export type PoolRegistrationCertificate = {
  type: CertificateType.POOL_REG;
  cert: {
    operator: string;
    vrfKeyHash: string;
    // absent on a 10-element certificate; null when the 11th element is nil
    blsKey?: BlsKey | null;
    pledge: string;
    cost: string;
    margin: [number, number];
    rewardAccount: string;
    poolOwners: Array<string>;
    relays: Array<Relay>;
    poolMetadata: {
      url: string;
      metadataHash: string;
    } | null;
  };
};

export type BlsKey = {
  publicKey: string;
  proofOfPossession: string;
};

export type PoolDeRegistrationCertificate = {
  type: CertificateType.POOL_DE_REG;
  cert: {
    poolKeyHash: string;
    epoch: number;
  };
};

export type Withdrawal = {
  rewardAccount: string;
  amount: string;
};

export type CostMdls = {
  plutusV1: Array<number> | undefined;
  plutusV2: Array<number> | undefined;
  plutusV3: Array<number> | undefined;
  plutusV4: Array<number> | undefined;
};

export type ProtocolParamUpdate = {
  minFeeA?: string;
  minFeeB?: string;
  maxBlockBodySize?: number;
  maxTransactionSize?: number;
  maxBlockHeaderSize?: number;
  stakeKeyDeposit?: string;
  poolDeposit?: string;
  poolRetireMaxEpoch?: number;
  n?: number;
  pledgeInfluence?: number;
  expansionRate?: number;
  treasuryGrowthRate?: number;
  minPoolCost?: string;
  adaPerUtxoByte?: string;
  costMdls?: CostMdls;
  exUnitPrices?: {
    mem: [number, number];
    steps: [number, number];
  };
  maxTxExUnits?: {
    mem: number;
    steps: number;
  };
  maxBlockExUnits?: {
    mem: number;
    steps: number;
  };
  maxValueSize?: number;
  collateralPercent?: number;
  maxCollateralInputs?: number;
  poolVotingThreshold?: {
    motionNoConfidence: number;
    committeeNormal: number;
    committeeNoConfidence: number;
    hfInitiation: number;
    securityParamVoting: number;
  };
  dRepVotingThreshold?: {
    motionNoConfidence: number;
    committeeNormal: number;
    committeeNoConfidence: number;
    updateConstitution: number;
    hfInitiation: number;
    networkParamVoting: number;
    economicParamVoting: number;
    technicalParamVoting: number;
    govParamVoting: number;
    treasuryWithdrawal: number;
  };
  minCommitteeSize?: number;
  committeeTermLimit?: number;
  govActionValidity?: number;
  govActionDeposit?: string;
  dRepDeposit?: string;
  dRepInactivity?: number;
  refScriptCostByte?: number;
  // keys 34 to 56, named as the ledger names them
  maxRefScriptSizePerBlock?: number;
  maxRefScriptSizePerTx?: number;
  refScriptCostStride?: number;
  refScriptCostMultiplier?: number;
  maxPledgeLeverage?: number | null;
  minPoolMargin?: number;
  leiosAnnouncementPeriodLength?: number;
  leiosVotePeriodLength?: number;
  leiosDiffusionPeriodLength?: number;
  leiosCommitteeSize?: number;
  leiosQuorumStakeThreshold?: number;
  maxEndorserBlockReferencesSize?: number;
  maxEndorserBlockTxsSize?: number;
  maxEndorserBlockExecutionUnits?: {
    mem: number;
    steps: number;
  };
  maxRefScriptSizePerEndorserBlock?: number;
  perasMinCandidateBlockAge?: number;
  perasHealingFactor?: number;
  perasCertBoost?: number;
  perasTargetCommitteeSize?: number;
  perasBootstrapRound?: number | null;
  perasQuorumThresholdSafetyMargin?: number;
  refInputsCostPerMultiAssetByte?: string;
  refInputsCostPerDatumByte?: string;
};

export type MetaDatum =
  | Map<MetaDatum, MetaDatum>
  | Array<MetaDatum>
  | number
  | bigint
  | Uint8Array
  | string;

export type Metadata = {
  label: number;
  data: MetaDatum;
};

export type AuxiliaryData = {
  metadata?: Array<Metadata>;
  nativeScripts?: Array<NativeScript>;
  plutusScripts?: Array<string>;
  plutusScriptsV2?: Array<string>;
  plutusScriptsV3?: Array<string>;
  plutusScriptsV4?: Array<string>;
};

enum DijkstraRedeemerTag {
  SPEND = 0,
  MINT = 1,
  CERT = 2,
  REWARD = 3,
  VOTE = 4,
  PROPOSAL = 5,
  GUARD = 6,
}
export { DijkstraRedeemerTag as RedeemerTag };

export type Redeemer = {
  index: number;
  tag: DijkstraRedeemerTag;
  plutusData: string;
  exUnits: {
    mem: number;
    steps: number;
  };
};

export type VKeyWitness = {
  vKey: string;
  signature: string;
};

export type BootstrapWitness = {
  publicKey: string;
  signature: string;
  chainCode: string;
  attributes: string;
};

export type Witnesses = {
  vKeyWitnesses?: Record<string, VKeyWitness>;
  nativeScripts?: Record<string, NativeScript>;
  bootstrapWitness?: Record<string, BootstrapWitness>;
  plutusScripts?: Record<string, string>;
  plutusData?: Record<string, string>;
  redeemers?: Array<Redeemer>;
  plutusScriptsV2?: Record<string, string>;
  plutusScriptsV3?: Record<string, string>;
  plutusScriptsV4?: Record<string, string>;
};

export type TransactionCertificate =
  | StakeDelegationCertificate
  | PoolRegistrationCertificate
  | PoolDeRegistrationCertificate
  | StakeRegistrationCertificate
  | StakeDeRegistrationCertificate
  | VoteDelegationCertificate
  | StakeVoteDelegationCertificate
  | StakeRegDelegationCertificate
  | VoteRegDelegationCertificate
  | StakeVoteRegDelegationCertificate
  | CommitteeAuthHotCertificate
  | CommitteeResignColdCertificate
  | DRepRegCertificate
  | DRepDeRegCertificate
  | DRepUpdateCertificate;

export type CollateralInput = {
  txId: string;
  index: number;
};

export type Voter = {
  type: VoterType;
  key: string;
};

export type GovActionId = {
  txId: string;
  index: number;
};

export type ParameterChangeAction = {
  type: GovActionType.PARAM_CHANGE_ACTION;
  action: {
    prevActionId: GovActionId | null;
    protocolParamUpdate: ProtocolParamUpdate;
    policyHash: string | null;
  };
};

export type HardForkInitAction = {
  type: GovActionType.HF_INIT_ACTION;
  action: {
    prevActionId: GovActionId | null;
    protocolVersion: [number, number];
  };
};

export type TreasuryWithdrawalsAction = {
  type: GovActionType.TREASURY_WITHDRAW_ACTION;
  action: {
    withdrawals: Array<Withdrawal>;
    policyHash: string | null;
  };
};

export type NoConfidenceAction = {
  type: GovActionType.NO_CONFIDENCE_ACTION;
  action: {
    prevActionId: GovActionId | null;
  };
};

export type UpdateCommitteeAction = {
  type: GovActionType.UPDATE_COMMITTEE_ACTION;
  action: {
    prevActionId: GovActionId | null;
    removeColdCred: Array<CommitteeColdCredential>;
    addColdCred: Array<{
      credential: CommitteeColdCredential;
      epoch: number;
    }>;
    threshold: number;
  };
};

export type NewConstitutionAction = {
  type: GovActionType.NEW_CONSTITUTION_ACTION;
  action: {
    prevActionId: GovActionId | null;
    constitution: {
      anchor: Anchor;
      scriptHash: string | null;
    };
  };
};

export type InfoAction = {
  type: GovActionType.INFO_ACTION;
};

export type GovAction =
  | ParameterChangeAction
  | HardForkInitAction
  | TreasuryWithdrawalsAction
  | NoConfidenceAction
  | UpdateCommitteeAction
  | NewConstitutionAction
  | InfoAction;

export type Vote = {
  govActionId: GovActionId;
  vote: VoteType;
  anchor: Anchor | null;
};

export type VotingProcedure = {
  voter: Voter;
  votes: Array<Vote>;
};

export type ProposalProcedure = {
  deposit: string;
  rewardAccount: string;
  govAction: GovAction;
  anchor: Anchor;
};

/** The fields a sub-transaction body and a top-level body share. */
export type SubTransactionBody = {
  // blake2b-256 of the body bytes as written: the transaction id
  hash: string;
  inputs: Array<TransactionInput>;
  outputs: Array<TransactionOutput>;
  ttl?: number;
  certificates?: Array<TransactionCertificate>;
  withdrawals?: Array<Withdrawal>;
  auxiliaryDataHash?: string;
  validityIntervalStart?: number;
  mint?: Array<Token>;
  scriptDataHash?: string;
  // body key 14, in written order (a guard redeemer's index points into it)
  guards?: Array<Guard>;
  // the key-hash guards, in written order; empty when every guard is a script. Absent without key 14.
  requiredSigners?: Array<string>;
  networkId?: number;
  referenceInputs?: Array<TransactionInput>;
  votingProcedures?: Array<VotingProcedure>;
  proposalProcedures?: Array<ProposalProcedure>;
  treasuryAmount?: string;
  donation?: string;
  requiredTopLevelGuards?: Array<RequiredTopLevelGuard>;
  directDeposits?: Array<DirectDeposit>;
  accountBalanceIntervals?: Array<AccountBalanceInterval>;
};

/** A sub-transaction (body key 23): `[sub_transaction_body, witness_set, auxiliary_data / nil]`. */
export type SubTransaction = SubTransactionBody & {
  witnesses: Witnesses;
  auxiliaryData: AuxiliaryData | null;
};

/** A top-level transaction body, as `parseTransaction` returns it. */
export type Transaction = SubTransactionBody & {
  fee: string;
  collaterals?: Array<CollateralInput>;
  collateralOutput?: TransactionOutput;
  totalCollateral?: string;
  subTransactions?: Array<SubTransaction>;
  startingAccountBalanceIntervals?: Array<AccountBalanceInterval>;
};

/** A transaction outside a block: `[body, witness_set, auxiliary_data / nil]`. */
export type StandaloneTransaction = Transaction & {
  witnesses: Witnesses;
  auxiliaryData: AuxiliaryData | null;
};

/** A transaction in a block: `[body, witness_set, auxiliary_data / nil, is_valid]`. */
export type BlockTransaction = StandaloneTransaction & {
  isValid: boolean;
};

export type InvalidTransaction = number;

export type LeiosCertificate = {
  signers: string;
  signature: string;
};

export type DijkstraBlock = {
  header: Header;
  transactions: Array<BlockTransaction>;
  leiosCertificate: LeiosCertificate | null;
  // the raw certificate bytes, hex
  perasCertificate: string | null;
  // compatibility view over the top-level transactions, as a Conway block has it
  witnesses: Array<Witnesses>;
  auxiliaryDataMap: Map<number, AuxiliaryData>;
  invalidTransactions: Array<InvalidTransaction>;
};

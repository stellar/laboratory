import * as amplitude from "@amplitude/analytics-browser";
import { getQueryStringState } from "@/helpers/getQueryStringState";
import { getAttribution } from "@/metrics/attribution";
import { AnyObject } from "@/types/types";

const AMPLITUDE_API_KEY_DEV = "21f9b86405da037f7b9d1f00a235a4fd";
const AMPLITUDE_API_KEY_PROD = "660a7cac35ad6ee81adc20f74cc74bba";

declare global {
  interface Window {
    __STELLAR_TRACKING_ENABLED__?: boolean;
  }
}

export const initTracking = () => {
  if (window.__STELLAR_TRACKING_ENABLED__) {
    return;
  }

  let apiKey = "";

  const { hostname } = window.location;

  if (["lab.stellar.org"].includes(hostname)) {
    apiKey = AMPLITUDE_API_KEY_PROD;
  } else if (hostname.endsWith(".previews.kube001.services.stellar-ops.com")) {
    apiKey = AMPLITUDE_API_KEY_DEV;
  }

  if (!apiKey) {
    return;
  }

  const options: amplitude.Types.BrowserOptions = {
    defaultTracking: false,
    // Disabling any "autocapture" events to make sure we don't track any
    // unwanted user info from the URL. Enabling only sessions tracking.
    autocapture: {
      attribution: false,
      pageViews: false,
      sessions: true,
      formInteractions: false,
      fileDownloads: false,
      elementInteractions: false,
    },
    trackingOptions: {
      ipAddress: false,
      language: true,
      platform: true,
    },
    logLevel:
      process.env.NODE_ENV === "development"
        ? amplitude.Types.LogLevel.Warn
        : amplitude.Types.LogLevel.None,
  };

  try {
    amplitude.init(apiKey, options);
    window.__STELLAR_TRACKING_ENABLED__ = true;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    // Do nothing
  }
};

export const trackEvent = (type: TrackingEvent, properties?: AnyObject) => {
  if (!window.__STELLAR_TRACKING_ENABLED__) {
    return;
  }

  const searchParams = getQueryStringState(window.location.search);

  const props = {
    network: searchParams?.network?.id,
    // Campaign UTM params saved on landing (e.g. from the NeevAI chat)
    ...getAttribution(),
    ...properties,
  };

  try {
    amplitude.track(type, props);

    if (process.env.NODE_ENV === "development") {
      console.log("Amplitude tracking: ", type, props);
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    // Do nothing
  }
};

export enum TrackingEvent {
  // Global
  PAGE_VIEW = "page view",
  MOBILE_NAV_CLICKED = "mobile nav clicked",
  SUBNAV_CLICKED = "subnav clicked",
  NETWORK_SWITCH = "network: switch",
  THEME_SET = "theme set",
  WALLET_KIT_SELECTED = "wallet kit selected",
  ADDRESS_LINK_CLICK = "address link: click",
  // Home
  HOME_TOP_BTN = "home: top btn",
  HOME_START_BUILDING = "home: start building",
  HOME_EXPLORE = "home: explore & inspect",
  HOME_TUTORIAL = "home: tutorial",
  HOME_NETWORKS_BTN = "home: networks btn",
  // XDR
  XDR_TO_JSON_SUCCESS = "xdr: to json: success",
  XDR_TO_JSON_STREAM_SUCCESS = "xdr: to json stream: success",
  XDR_TO_JSON_ERROR = "xdr: to json: error",
  XDR_TO_JSON_FETCH_XDR = "xdr: to json: fetch xdr",
  XDR_TO_JSON_CLEAR = "xdr: to json: clear",
  XDR_FROM_JSON_SUCCESS = "xdr: from json: success",
  XDR_FROM_JSON_ERROR = "xdr: from json: error",
  XDR_FROM_JSON_CLEAR = "xdr: from json: clear",
  XDR_DIFF_SUCCESS = "xdr: diff: success",
  XDR_DIFF_ERROR = "xdr: diff: error",
  XDR_DIFF_CLEAR = "xdr: diff: clear",
  // Account
  ACCOUNT_CREATE_GENERATE_KEYPAIR = "account: create: generate keypair",
  ACCOUNT_CREATE_FUND_ACCOUNT = "account: create: fund account",
  ACCOUNT_CREATE_FUND_ACCOUNT_SUCCESS = "account: create: fund account: success",
  ACCOUNT_CREATE_FUND_ACCOUNT_ERROR = "account: create: fund account: error",
  ACCOUNT_CREATE_SAVE = "account: create: save account",
  ACCOUNT_SAVED_ADD_MANUALLY = "account: saved: add manually",
  ACCOUNT_FUND_FUND_ACCOUNT = "account: fund: fund account",
  ACCOUNT_FUND_FUND_ACCOUNT_SUCCESS = "account: fund: fund account: success",
  ACCOUNT_FUND_FUND_ACCOUNT_ERROR = "account: fund: fund account: error",
  ACCOUNT_FUND_ADD_TRUSTLINE_SUCCESS = "account: fund: add trustline: success",
  ACCOUNT_FUND_ADD_TRUSTLINE_ERROR = "account: fund: add trustline: error",
  ACCOUNT_FUND_FILL = "account: fund: fill generated key",
  ACCOUNT_MUXED_CREATE = "account: muxed: create",
  ACCOUNT_MUXED_PARSE = "account: muxed: parse",
  // Transactions - build
  TRANSACTION_BUILD_ADD_OPERATION = "transaction: build: add operation",
  TRANSACTION_BUILD_SAVE = "transaction: build: save",
  TRANSACTION_BUILD_OPERATIONS_OP_TYPE = "transaction: build: operations: operation type",
  TRANSACTION_BUILD_OPERATIONS_CLEAR = "transaction: build: operations: clear",
  TRANSACTION_BUILD_OPERATIONS_ACTION_DUPLICATE = "transaction: build: operations: action: duplicate",
  TRANSACTION_BUILD_OPERATIONS_ACTION_UP = "transaction: build: operations: action: up",
  TRANSACTION_BUILD_OPERATIONS_ACTION_DOWN = "transaction: build: operations: action: down",
  TRANSACTION_BUILD_OPERATIONS_ACTION_DELETE = "transaction: build: operations: action: delete",
  TRANSACTION_BUILD_VIEW_IN_XDR = "transaction: build: view in xdr",
  TRANSACTION_BUILD_INVOKE_CONTRACT = "transaction: build: invoke contract",
  // Transactions - import
  TRANSACTION_IMPORT_XDR_PASTE = "transaction: import: xdr paste",
  TRANSACTION_IMPORT_XDR_VALID = "transaction: import: xdr valid",
  TRANSACTION_IMPORT_XDR_INVALID = "transaction: import: xdr invalid",
  // Transactions - sign
  TRANSACTION_SIGN_SECRET_KEY_SUCCESS = "transaction: sign: secret key: success",
  TRANSACTION_SIGN_SECRET_KEY_ERROR = "transaction: sign: secret key: error",
  TRANSACTION_SIGN_HARDWARE_SUCCESS = "transaction: sign: hardware: success",
  TRANSACTION_SIGN_HARDWARE_ERROR = "transaction: sign: hardware: error",
  TRANSACTION_SIGN_SIGNATURE_SUCCESS = "transaction: sign: signature: success",
  TRANSACTION_SIGN_SIGNATURE_ERROR = "transaction: sign: signature: error",
  TRANSACTION_SIGN_WALLET = "transaction: sign: wallet",
  // Transactions - simulate
  TRANSACTION_SIMULATE = "transaction: simulate",
  TRANSACTION_SIMULATE_SUCCESS = "transaction: simulate: success",
  TRANSACTION_SIMULATE_ERROR = "transaction: simulate: error",
  // Transactions - Soroban auth
  SOROBAN_AUTH_ENTRIES_DETECTED = "soroban auth: entries detected",
  SOROBAN_AUTH_CARD_EXPAND = "soroban auth: card expand",
  SOROBAN_AUTH_SIGN_MODE_CHANGE = "soroban auth: sign mode change",
  SOROBAN_AUTH_SIGN_ALL_SUCCESS = "soroban auth: sign all: success",
  SOROBAN_AUTH_SIGN_ALL_ERROR = "soroban auth: sign all: error",
  SOROBAN_AUTH_SIGN_ENTRY_SUCCESS = "soroban auth: sign entry: success",
  SOROBAN_AUTH_SIGN_ENTRY_ERROR = "soroban auth: sign entry: error",
  SOROBAN_AUTH_ASSEMBLY_SUCCESS = "soroban auth: assembly: success",
  SOROBAN_AUTH_ASSEMBLY_ERROR = "soroban auth: assembly: error",
  SOROBAN_AUTO_ASSEMBLY_ERROR = "soroban: auto-assembly: error",
  // Transactions - Soroban build
  SOROBAN_BUILD_FUNCTION_SELECT = "soroban build: invoke contract - function select",
  SOROBAN_BUILD_ARG_CHANGE = "soroban build: invoke contract - arg change",
  // Transactions - validate
  TRANSACTION_VALIDATE_AUTH_ENFORCE_SUCCESS = "transaction: validate: auth enforce: success",
  TRANSACTION_VALIDATE_AUTH_ENFORCE_FAILURE = "transaction: validate: auth enforce: failure",
  // Transactions - submit
  TRANSACTION_SUBMIT_SUCCESS = "transaction: submit: success",
  TRANSACTION_SUBMIT_ERROR = "transaction: submit: error",
  TRANSACTION_SUBMIT_SIMULATE = "transaction: submit: simulate",
  TRANSACTION_SUBMIT_SAVE = "transaction: submit: save",
  // Transactions - fee bump
  TRANSACTION_FEE_BUMP_VIEW_XDR = "transaction: fee bump: view xdr",
  // Transactions - saved
  TRANSACTION_SAVED_VIEW_SUBMITTER = "transaction: saved: view in submitter",
  TRANSACTION_SAVED_VIEW_BUILDER = "transaction: saved: view in builder",
  TRANSACTION_SAVED_DELETE = "transaction: saved: delete",
  TRANSACTION_SAVED_EDIT_SAVE = "transaction: saved: edit: save",
  // Transactions - CLI sign
  TRANSACTION_CLI_SIGN = "transaction: cli: sign",
  // Endpoints
  ENDPOINTS_SUBMIT = "endpoints: submit",
  ENDPOINTS_SUBMIT_SUCCESS = "endpoints: submit: success",
  ENDPOINTS_SUBMIT_ERROR = "endpoints: submit: error",
  ENDPOINTS_SAVE = "endpoints: horizon: save",
  // Endpoints - saved
  ENDPOINTS_SAVED_TAB = "endpoints: saved: tab",
  ENDPOINTS_SAVED_VIEW = "endpoints: saved: view",
  ENDPOINTS_SAVED_EDIT = "endpoints: saved: edit",
  ENDPOINTS_SAVED_DELETE = "endpoints: saved: delete",
  // Smart Contracts - Contract Explorer
  SMART_CONTRACTS_EXPLORER_LOAD_CONTRACT = "smart contracts: explorer: load contract",
  SMART_CONTRACTS_EXPLORER_CLEAR_CONTRACT = "smart contracts: explorer: clear contract",
  SMART_CONTRACTS_EXPLORER_TAB = "smart contracts: explorer: tab",
  SMART_CONTRACTS_EXPLORER_SAVE = "smart contracts: explorer: save contract id",
  SMART_CONTRACTS_SAVED_VIEW_IN_EXPLORER = "smart contracts: saved: view in contract explorer",
  SMART_CONTRACTS_EXPLORER_STORAGE_LOADED = "smart contracts: explorer: storage: loaded",
  SMART_CONTRACTS_EXPLORER_STORAGE_ERROR = "smart contracts: explorer: storage: error",
  SMART_CONTRACTS_EXPLORER_STORAGE_RESTORE = "smart contracts: explorer: storage: restore",
  SMART_CONTRACTS_EXPLORER_STORAGE_SORT = "smart contracts: explorer: storage: sort",
  SMART_CONTRACTS_EXPLORER_STORAGE_PAGE = "smart contracts: explorer: storage: page",
  // Smart Contracts - Invoke Contract
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SELECTED_XDR_FORMAT = "smart contracts: explorer: invoke contract: simulate: xdr format selected",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE = "smart contracts: explorer: invoke contract: simulate",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE_SUCCESS = "smart contracts: explorer: invoke contract: simulate: success",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE_ERROR = "smart contracts: explorer: invoke contract: simulate: error",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT = "smart contracts: explorer: invoke contract: submit",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT_SUCCESS = "smart contracts: explorer: invoke contract: submit: success",
  SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT_ERROR = "smart contracts: explorer: invoke contract: submit: error",
  // Smart Contracts - Deploy Contract
  DEPLOY_CONTRACT_UPLOAD_BUILD = "smart contracts: deploy: upload: build",
  DEPLOY_CONTRACT_UPLOAD_BUILD_ERROR = "smart contracts: deploy: upload: build: error",
  DEPLOY_CONTRACT_UPLOAD_SUBMIT_SUCCESS = "smart contracts: deploy: upload: submit: success",
  DEPLOY_CONTRACT_UPLOAD_SUBMIT_ERROR = "smart contracts: deploy: upload: submit: error",
  DEPLOY_CONTRACT_WASM_ALREADY_UPLOADED = "smart contracts: deploy: wasm already uploaded",
  DEPLOY_CONTRACT_CONSTRUCTOR_ERROR = "smart contracts: deploy: constructor schema: error",
  DEPLOY_CONTRACT_BUILD = "smart contracts: deploy: build",
  DEPLOY_CONTRACT_BUILD_ERROR = "smart contracts: deploy: build: error",
  DEPLOY_CONTRACT_BUILD_SUBMIT_SUCCESS = "smart contracts: deploy: build: submit: success",
  DEPLOY_CONTRACT_BUILD_SUBMIT_ERROR = "smart contracts: deploy: build: submit: error",
  DEPLOY_CONTRACT_VIEW_IN_EXPLORER = "smart contracts: deploy: view in contract explorer",
  // Sign message
  SIGN_MESSAGE_TAB = "sign message: tab",
  SIGN_MESSAGE_SIGN_SUCCESS = "sign message: sign: success",
  SIGN_MESSAGE_SIGN_ERROR = "sign message: sign: error",
  SIGN_MESSAGE_VERIFY_VALID = "sign message: verify: valid",
  SIGN_MESSAGE_VERIFY_INVALID = "sign message: verify: invalid",
  // Code Editor
  CODE_EDITOR_FULL_SCREEN_MODE = "code editor: full screen mode",
  // Transaction Dashboard
  TRANSACTION_DASHBOARD_LOAD_TX_AUTO = "transaction dashboard: autoload tx",
  TRANSACTION_DASHBOARD_LOAD_TX = "transaction dashboard: load tx",
  TRANSACTION_DASHBOARD_CLEAR_TX = "transaction dashboard: clear tx",
  TRANSACTION_DASHBOARD_TAB = "transaction dashboard: explorer: tab",
  TRANSACTION_DASHBOARD_FETCH_LATEST_TX = "transaction dashboard: fetch latest tx",
}

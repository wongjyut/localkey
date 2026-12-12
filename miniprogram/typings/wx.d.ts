// Minimal WeChat Mini Program global typings (zero external dependency)
declare function App<T extends Record<string, any>>(options: T & {
  onLaunch?: (options?: any) => void;
  onShow?: (options?: any) => void;
  onHide?: () => void;
}): void;

declare function Page<TData extends Record<string, any>, TCustom extends Record<string, any>>(
  options: {
    data?: TData;
    onLoad?: (query: Record<string, string | undefined>) => void;
    onShow?: () => void;
    onHide?: () => void;
    onUnload?: () => void;
    setData?: (data: Partial<TData> & Record<string, any>, callback?: () => void) => void;
  } & TCustom & ThisType<{
    data: TData;
    setData: (data: Partial<TData> & Record<string, any>, callback?: () => void) => void;
  } & TCustom>
): void;

declare function getApp<T = any>(): T;
declare function getCurrentPages(): Array<{ route: string; [key: string]: any }>;

declare const wx: {
  env: {
    USER_DATA_PATH: string;
  };
  getStorageSync(key: string): any;
  setStorageSync(key: string, data: any): void;
  removeStorageSync(key: string): void;
  setStorage(options: {
    key: string;
    data: any;
    encrypt?: boolean;
    success?: (res: any) => void;
    fail?: (err: any) => void;
  }): void;
  getStorage(options: {
    key: string;
    encrypt?: boolean;
    success?: (res: { data: any }) => void;
    fail?: (err: any) => void;
  }): void;
  removeStorage(options: {
    key: string;
    success?: (res: any) => void;
    fail?: (err: any) => void;
  }): void;
  getRandomValues?(options: {
    length: number;
    success?: (res: { randomValues: ArrayBuffer }) => void;
    fail?: (err: any) => void;
  }): void;
  checkIsSupportSoterAuthentication(options: {
    success?: (res: { supportMode: string[] }) => void;
    fail?: (err: any) => void;
  }): void;
  checkIsSoterEnrolledInDevice?(options: {
    checkAuthMode: string;
    success?: (res: { isEnrolled: boolean }) => void;
    fail?: (err: any) => void;
  }): void;
  startSoterAuthentication(options: {
    requestAuthModes: string[];
    challenge: string;
    authContent: string;
    success?: (res: any) => void;
    fail?: (err: any) => void;
  }): void;
  setClipboardData(options: {
    data: string;
    success?: (res: any) => void;
    fail?: (err: any) => void;
  }): void;
  getClipboardData(options: {
    success?: (res: { data: string }) => void;
    fail?: (err: any) => void;
  }): void;
  vibrateShort(options?: { type?: 'heavy' | 'medium' | 'light' }): void;
  showToast(options: {
    title: string;
    icon?: 'success' | 'error' | 'loading' | 'none';
    duration?: number;
  }): void;
  showLoading(options: { title: string; mask?: boolean }): void;
  hideLoading(): void;
  showModal(options: {
    title: string;
    content?: string;
    editable?: boolean;
    placeholderText?: string;
    showCancel?: boolean;
    cancelText?: string;
    confirmText?: string;
    confirmColor?: string;
    success?: (res: { confirm: boolean; cancel: boolean; content?: string }) => void;
    fail?: (err: any) => void;
  }): void;
  showActionSheet(options: {
    itemList: string[];
    itemColor?: string;
    success?: (res: { tapIndex: number }) => void;
    fail?: (err: any) => void;
  }): void;
  navigateTo(options: { url: string }): void;
  redirectTo(options: { url: string }): void;
  reLaunch(options: { url: string }): void;
  navigateBack(options?: { delta?: number }): void;
  setNavigationBarTitle(options: { title: string }): void;
  getFileSystemManager(): {
    writeFileSync(filePath: string, data: string | ArrayBuffer, encoding?: string): void;
    readFileSync(filePath: string, encoding?: string): string | ArrayBuffer;
    unlinkSync(filePath: string): void;
  };
  shareFileMessage(options: {
    filePath: string;
    fileName?: string;
    success?: (res: any) => void;
    fail?: (err: any) => void;
  }): void;
  chooseMessageFile(options: {
    count: number;
    type?: 'all' | 'video' | 'image' | 'file';
    extension?: string[];
    success?: (res: { tempFiles: Array<{ path: string; name: string; size: number }> }) => void;
    fail?: (err: any) => void;
  }): void;
};

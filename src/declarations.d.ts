declare module 'qrcode' {
  interface QRCodeOptions {
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    version?: number;
    margin?: number;
    scale?: number;
    width?: number;
    color?: {
      dark?: string;
      light?: string;
    };
  }

  interface QRCodeObject {
    modules: {
      size: number;
      data: Uint8Array;
      get(row: number, col: number): boolean | number;
    };
    version: number;
    errorCorrectionLevel: { bit: number };
    maskPattern: number;
    segments: unknown[];
  }

  function create(text: string, options?: QRCodeOptions): QRCodeObject;
  function toString(text: string, options?: QRCodeOptions & { type?: 'svg' | 'utf8' }): Promise<string>;
  function toDataURL(text: string, options?: QRCodeOptions): Promise<string>;

  export default {
    create,
    toString,
    toDataURL,
  };
}

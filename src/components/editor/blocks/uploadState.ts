import type React from 'react';

/** Upload progress shared by a block's header notices and its type-specific editor. */
export interface BlockUploadState {
  isUploading: boolean;
  setIsUploading: React.Dispatch<React.SetStateAction<boolean>>;
  setUploadError: React.Dispatch<React.SetStateAction<string | null>>;
  setUploadProgressMsg: React.Dispatch<React.SetStateAction<string | null>>;
}

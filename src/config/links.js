export const BATCH_DRIVE_UPLOAD_URL =
  'https://drive.google.com/drive/folders/16BrFdSnStKaSChOlcYdIbTFu4xvHRehI?usp=sharing';

export const BATCH_DRIVE_FEED_URL =
  'https://script.google.com/macros/s/AKfycbzF3-TIWzj5ddXI-IP8pM3omyHcQaVPoymowjHlTAwjTievEfRbPzo0UuE7cAh8BdM2/exec';

export const SUBJECT_DRIVE_FOLDERS = {
  BT11CT01: 'https://drive.google.com/drive/folders/1fp3V-38c6TM-KkXB5QRvgNe3IexoXK9K?usp=sharing',
  DIY11CL01: 'https://drive.google.com/drive/folders/1dWBB3FWejb9NVrqkOOPorVRrqkpiCD-T?usp=sharing',
  EE11CT01: 'https://drive.google.com/drive/folders/1nXkWH0gFLIGHg7Zch6YTFMxTCnRJZouB?usp=sharing',
  HS11CT03: 'https://drive.google.com/drive/folders/1V2Axzr9YULEPUkK1GgdD5H1aGQ8vdIPG?usp=sharing',
  MA11CT01: 'https://drive.google.com/drive/folders/1t3WiNqXa1AZXiFw1FfVLewgtyAGVRZJL?usp=drive_link',
  PH11CT01: 'https://drive.google.com/drive/folders/1Oedfaut2cZtxTZYXAu1ZYgUYXxinRCAY?usp=sharing',
  PH11CL01: 'https://drive.google.com/drive/folders/1Oedfaut2cZtxTZYXAu1ZYgUYXxinRCAY?usp=sharing',
  CS11CT01: 'https://drive.google.com/drive/folders/12a8kVlaqIcD2ddzRp92a3TmN4kLvf6Y3?usp=sharing',
  CS11CL01: 'https://drive.google.com/drive/folders/12a8kVlaqIcD2ddzRp92a3TmN4kLvf6Y3?usp=sharing',
};

export function getUploadFolderUrl(subjectCode) {
  if (subjectCode && subjectCode !== 'ALL' && SUBJECT_DRIVE_FOLDERS[subjectCode]) {
    return SUBJECT_DRIVE_FOLDERS[subjectCode];
  }
  return BATCH_DRIVE_UPLOAD_URL;
}

export function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

export function optStr(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v === "" ? null : v;
}

export function num(fd: FormData, key: string): number {
  const v = str(fd, key);
  return v === "" ? 0 : Number(v);
}

export function optNum(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  return v === "" ? null : Number(v);
}

export function optDate(fd: FormData, key: string): Date | null {
  const v = str(fd, key);
  return v === "" ? null : new Date(v);
}

export function checked(fd: FormData, key: string): boolean {
  return fd.get(key) === "on" || fd.get(key) === "true";
}

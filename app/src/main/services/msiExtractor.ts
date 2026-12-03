import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import { getUnpacked7zaPath } from './downloadManager'

export interface MsiExtractProgress {
  phase: 'extracting-cab' | 'unpacking-cab' | 'mapping-files'
  percent: number
}

/**
 * Extracts a Windows Installer (.msi) package cleanly WITHOUT admin permissions,
 * WITHOUT invoking msiexec.exe, and WITHOUT touching HKLM, C:\Config.Msi, or Program Files.
 *
 * Uses Windows' built-in msi.dll in read-only mode (MSIDBOPEN_READONLY = 0) to:
 *   1. Extract embedded cabinet streams from the `_Streams` table
 *   2. Unpack cabinet files via bundled 7za.exe
 *   3. Read `Directory`, `Component`, and `File` tables in compiled C# and move every file
 *      into its exact relative directory tree inside `targetDir`.
 */
export async function extractMsiZeroAdmin(
  msiPath: string,
  targetDir: string,
  tempWorkDir: string,
  onProgress?: (p: MsiExtractProgress) => void
): Promise<{ extractedFiles: number }> {
  await fs.promises.rm(targetDir, { recursive: true, force: true })
  await fs.promises.mkdir(targetDir, { recursive: true })
  await fs.promises.rm(tempWorkDir, { recursive: true, force: true })
  await fs.promises.mkdir(tempWorkDir, { recursive: true })

  const sevenZaPath = getUnpacked7zaPath()
  if (!fs.existsSync(sevenZaPath)) {
    throw new Error(`Bundled 7za.exe not found at ${sevenZaPath}`)
  }

  onProgress?.({ phase: 'extracting-cab', percent: 8 })

  const helperScriptPath = path.join(tempWorkDir, 'extract-msi.ps1')
  const psScript = `param(
  [string]$MsiPath,
  [string]$TargetDir,
  [string]$WorkDir,
  [string]$SevenZaPath
)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public static class EduRipMsiExtractor {
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    public static extern uint MsiOpenDatabaseW(string szDatabasePath, IntPtr szPersist, out IntPtr phDatabase);
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    public static extern uint MsiDatabaseOpenViewW(IntPtr hDatabase, string szQuery, out IntPtr phView);
    [DllImport("msi.dll")]
    public static extern uint MsiViewExecute(IntPtr hView, IntPtr hRecord);
    [DllImport("msi.dll")]
    public static extern uint MsiViewFetch(IntPtr hView, out IntPtr phRecord);
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    public static extern uint MsiRecordGetStringW(IntPtr hRecord, uint iField, StringBuilder szValueBuf, ref uint pcchValueBuf);
    [DllImport("msi.dll")]
    public static extern uint MsiRecordReadStream(IntPtr hRecord, uint iField, byte[] szDataBuf, ref uint pcbDataBuf);
    [DllImport("msi.dll")]
    public static extern uint MsiCloseHandle(IntPtr hAny);

    private static string GetString(IntPtr hRec, uint field) {
        uint cap = 512;
        var sb = new StringBuilder((int)cap);
        uint r = MsiRecordGetStringW(hRec, field, sb, ref cap);
        if (r == 234) { // ERROR_MORE_DATA
            cap += 16;
            sb = new StringBuilder((int)cap);
            r = MsiRecordGetStringW(hRec, field, sb, ref cap);
        }
        if (r != 0) return "";
        return sb.ToString();
    }

    private static string CleanLongName(string raw) {
        if (string.IsNullOrEmpty(raw)) return "";
        int colon = raw.IndexOf(':');
        if (colon >= 0) raw = raw.Substring(0, colon);
        int pipe = raw.IndexOf('|');
        if (pipe >= 0) return raw.Substring(pipe + 1);
        return raw;
    }

    public static string[] ExtractEmbeddedCabinets(string msiPath, string cabOutDir) {
        Directory.CreateDirectory(cabOutDir);
        var cabs = new List<string>();
        IntPtr hDb;
        uint r = MsiOpenDatabaseW(msiPath, IntPtr.Zero, out hDb);
        if (r != 0) throw new Exception("MsiOpenDatabaseW failed with code " + r);
        try {
            var streamNames = new List<string>();
            IntPtr hView;
            r = MsiDatabaseOpenViewW(hDb, "SELECT \`Cabinet\` FROM \`Media\`", out hView);
            if (r == 0) {
                try {
                    if (MsiViewExecute(hView, IntPtr.Zero) == 0) {
                        IntPtr hRec;
                        while (MsiViewFetch(hView, out hRec) == 0) {
                            try {
                                string cab = GetString(hRec, 1);
                                if (!string.IsNullOrEmpty(cab) && cab.StartsWith("#")) {
                                    string name = cab.Substring(1);
                                    if (!streamNames.Contains(name)) streamNames.Add(name);
                                }
                            } finally { MsiCloseHandle(hRec); }
                        }
                    }
                } finally { MsiCloseHandle(hView); }
            }

            foreach (string sName in streamNames) {
                string sql = "SELECT \`Data\` FROM \`_Streams\` WHERE \`Name\` = '" + sName.Replace("'", "''") + "'";
                IntPtr hSView;
                r = MsiDatabaseOpenViewW(hDb, sql, out hSView);
                if (r != 0) throw new Exception("Unable to query MSI stream " + sName + ": " + r);
                try {
                    r = MsiViewExecute(hSView, IntPtr.Zero);
                    if (r != 0) throw new Exception("MsiViewExecute failed for " + sName + ": " + r);
                    IntPtr hRec;
                    r = MsiViewFetch(hSView, out hRec);
                    if (r != 0) throw new Exception("MSI stream not found: " + sName);
                    try {
                        string safeName = sName.EndsWith(".cab", StringComparison.OrdinalIgnoreCase) ? sName : (sName + ".cab");
                        string outPath = Path.Combine(cabOutDir, safeName);
                        byte[] buf = new byte[1024 * 1024];
                        using (var fs = new FileStream(outPath, FileMode.Create, FileAccess.Write)) {
                            while (true) {
                                uint cb = (uint)buf.Length;
                                r = MsiRecordReadStream(hRec, 1, buf, ref cb);
                                if (r != 0) throw new Exception("MsiRecordReadStream failed: " + r);
                                if (cb == 0) break;
                                fs.Write(buf, 0, (int)cb);
                            }
                        }
                        cabs.Add(outPath);
                    } finally { MsiCloseHandle(hRec); }
                } finally { MsiCloseHandle(hSView); }
            }
        } finally { MsiCloseHandle(hDb); }
        return cabs.ToArray();
    }

    public static int MapExtractedFiles(string msiPath, string rawCabDir, string targetDir) {
        IntPtr hDb;
        uint r = MsiOpenDatabaseW(msiPath, IntPtr.Zero, out hDb);
        if (r != 0) throw new Exception("MsiOpenDatabaseW failed with code " + r);
        try {
            var dirParent = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var dirName = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            IntPtr hView;
            r = MsiDatabaseOpenViewW(hDb, "SELECT \`Directory\`, \`Directory_Parent\`, \`DefaultDir\` FROM \`Directory\`", out hView);
            if (r != 0) throw new Exception("Directory query failed: " + r);
            try {
                MsiViewExecute(hView, IntPtr.Zero);
                IntPtr hRec;
                while (MsiViewFetch(hView, out hRec) == 0) {
                    try {
                        string id = GetString(hRec, 1);
                        string parent = GetString(hRec, 2);
                        string def = CleanLongName(GetString(hRec, 3));
                        dirParent[id] = parent;
                        dirName[id] = def;
                    } finally { MsiCloseHandle(hRec); }
                }
            } finally { MsiCloseHandle(hView); }

            var resolvedCache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            Func<string, int, string> resolveDir = null;
            resolveDir = (id, depth) => {
                if (string.IsNullOrEmpty(id) || id.Equals("TARGETDIR", StringComparison.OrdinalIgnoreCase) || depth > 48) return "";
                string cached;
                if (resolvedCache.TryGetValue(id, out cached)) return cached;
                string parent;
                string seg;
                if (!dirParent.TryGetValue(id, out parent)) return "";
                dirName.TryGetValue(id, out seg);
                string parentPath = resolveDir(parent, depth + 1);
                string res;
                if (string.IsNullOrEmpty(seg) || seg == ".") {
                    res = parentPath;
                } else if (string.IsNullOrEmpty(parentPath)) {
                    res = seg;
                } else {
                    res = Path.Combine(parentPath, seg);
                }
                resolvedCache[id] = res;
                return res;
            };

            var compDir = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            r = MsiDatabaseOpenViewW(hDb, "SELECT \`Component\`, \`Directory_\` FROM \`Component\`", out hView);
            if (r != 0) throw new Exception("Component query failed: " + r);
            try {
                MsiViewExecute(hView, IntPtr.Zero);
                IntPtr hRec;
                while (MsiViewFetch(hView, out hRec) == 0) {
                    try {
                        compDir[GetString(hRec, 1)] = GetString(hRec, 2);
                    } finally { MsiCloseHandle(hRec); }
                }
            } finally { MsiCloseHandle(hView); }

            var createdDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            int moved = 0;

            r = MsiDatabaseOpenViewW(hDb, "SELECT \`File\`, \`Component_\`, \`FileName\` FROM \`File\`", out hView);
            if (r != 0) throw new Exception("File query failed: " + r);
            try {
                MsiViewExecute(hView, IntPtr.Zero);
                IntPtr hRec;
                while (MsiViewFetch(hView, out hRec) == 0) {
                    try {
                        string fKey = GetString(hRec, 1);
                        string cId = GetString(hRec, 2);
                        string fName = CleanLongName(GetString(hRec, 3));
                        if (string.IsNullOrEmpty(fKey) || string.IsNullOrEmpty(fName)) continue;

                        string srcPath = Path.Combine(rawCabDir, fKey);
                        if (!File.Exists(srcPath)) continue;

                        string dId;
                        compDir.TryGetValue(cId, out dId);
                        string relDir = resolveDir(dId ?? "", 0);
                        string destDir = string.IsNullOrEmpty(relDir) ? targetDir : Path.Combine(targetDir, relDir);
                        if (createdDirs.Add(destDir)) {
                            Directory.CreateDirectory(destDir);
                        }
                        string destPath = Path.Combine(destDir, fName);
                        if (File.Exists(destPath)) File.Delete(destPath);
                        File.Move(srcPath, destPath);
                        moved++;
                    } finally { MsiCloseHandle(hRec); }
                }
            } finally { MsiCloseHandle(hView); }

            return moved;
        } finally { MsiCloseHandle(hDb); }
    }
}
'@

$cabDir = Join-Path $WorkDir 'cabs'
$rawDir = Join-Path $WorkDir 'raw'
New-Item -ItemType Directory -Force -Path $cabDir, $rawDir | Out-Null

Write-Output 'PHASE:extracting-cab:15'
$cabs = [EduRipMsiExtractor]::ExtractEmbeddedCabinets($MsiPath, $cabDir)
if (-not $cabs -or $cabs.Length -eq 0) {
  throw 'MSI package did not contain any embedded cabinet streams.'
}

Write-Output 'PHASE:unpacking-cab:35'
$idx = 0
foreach ($cab in $cabs) {
  & $SevenZaPath x $cab "-o$rawDir" -y | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "7za failed to unpack cabinet $cab (exit $LASTEXITCODE)"
  }
  $idx++
  $pct = 35 + [int](45 * ($idx / [double]$cabs.Length))
  Write-Output "PHASE:unpacking-cab:$pct"
}

Write-Output 'PHASE:mapping-files:85'
$count = [EduRipMsiExtractor]::MapExtractedFiles($MsiPath, $rawDir, $TargetDir)
Write-Output "MAPPED_COUNT:$count"
Write-Output 'PHASE:mapping-files:100'
`

  await fs.promises.writeFile(helperScriptPath, psScript, 'utf8')

  let extractedFiles = 0
  try {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          helperScriptPath,
          '-MsiPath',
          msiPath,
          '-TargetDir',
          targetDir,
          '-WorkDir',
          tempWorkDir,
          '-SevenZaPath',
          sevenZaPath
        ],
        {
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe']
        }
      )

      let stderr = ''
      let stdoutBuf = ''

      proc.stdout?.on('data', (chunk: Buffer) => {
        stdoutBuf += chunk.toString()
        const lines = stdoutBuf.split(/\r?\n/)
        stdoutBuf = lines.pop() || ''
        for (const rawLine of lines) {
          const line = rawLine.trim()
          if (line.startsWith('PHASE:')) {
            const [, phase, pctStr] = line.split(':')
            const percent = parseInt(pctStr, 10)
            if (
              (phase === 'extracting-cab' ||
                phase === 'unpacking-cab' ||
                phase === 'mapping-files') &&
              !Number.isNaN(percent)
            ) {
              onProgress?.({ phase, percent })
            }
          } else if (line.startsWith('MAPPED_COUNT:')) {
            extractedFiles = parseInt(line.slice('MAPPED_COUNT:'.length), 10) || 0
          }
        }
      })

      proc.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString()
      })

      proc.on('error', reject)
      proc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`Zero-admin MSI extraction failed (${code}): ${stderr.trim()}`))
      })
    })
  } finally {
    await fs.promises.rm(tempWorkDir, { recursive: true, force: true }).catch(() => {})
  }

  return { extractedFiles }
}

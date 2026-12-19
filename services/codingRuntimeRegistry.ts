/**
 * Sentinel AI — Extensible 16-Language Coding Runtime Registry
 *
 * Every language carries its Monaco editor language ID, file extension,
 * compiler/interpreter command metadata, default resource limits, and starter code.
 * Frontend UIs MUST only mark a language as selectable/available when verified
 * active by the backend/sandbox runtime probe (`GET /api/exam/code/runtimes`).
 */

import { apiUrl } from './apiConfig';

export interface CodingLanguageSpec {
    id: string;
    label: string;
    monacoLanguage: string;
    extension: string;
    runtimeVersion: string;
    compileCmd: string | null;
    runCmd: string;
    defaultTimeoutMs: number;
    defaultMemoryMb: number;
    starterCode: string;
    available: boolean;
    unavailableReason?: string;
}

export const CODING_LANGUAGE_REGISTRY: CodingLanguageSpec[] = [
    {
        id: 'javascript',
        label: 'JavaScript (Node.js)',
        monacoLanguage: 'javascript',
        extension: '.js',
        runtimeVersion: 'Node.js 22+',
        compileCmd: null,
        runCmd: 'node solution.js',
        defaultTimeoutMs: 2000,
        defaultMemoryMb: 128,
        starterCode: `// Read from stdin or implement solve(input)\nconst fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\nconsole.log(input);\n`,
        available: false
    },
    {
        id: 'typescript',
        label: 'TypeScript',
        monacoLanguage: 'typescript',
        extension: '.ts',
        runtimeVersion: 'TypeScript / Node',
        compileCmd: 'tsc solution.ts',
        runCmd: 'node solution.js',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 192,
        starterCode: `import * as fs from 'fs';\nconst input: string = fs.readFileSync(0, 'utf8').trim();\nconsole.log(input);\n`,
        available: false
    },
    {
        id: 'python',
        label: 'Python 3',
        monacoLanguage: 'python',
        extension: '.py',
        runtimeVersion: 'Python 3.11+',
        compileCmd: null,
        runCmd: 'python3 solution.py',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 128,
        starterCode: `import sys\n\ndef solve():\n    data = sys.stdin.read().strip()\n    print(data)\n\nif __name__ == '__main__':\n    solve()\n`,
        available: false
    },
    {
        id: 'java',
        label: 'Java (JDK 21)',
        monacoLanguage: 'java',
        extension: '.java',
        runtimeVersion: 'OpenJDK 21',
        compileCmd: 'javac Solution.java',
        runCmd: 'java Solution',
        defaultTimeoutMs: 3000,
        defaultMemoryMb: 256,
        starterCode: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (sc.hasNextLine()) {\n            System.out.println(sc.nextLine());\n        }\n    }\n}\n`,
        available: false
    },
    {
        id: 'c',
        label: 'C (GCC)',
        monacoLanguage: 'c',
        extension: '.c',
        runtimeVersion: 'GCC C17',
        compileCmd: 'gcc -O2 -std=c17 solution.c -o solution',
        runCmd: './solution',
        defaultTimeoutMs: 2000,
        defaultMemoryMb: 128,
        starterCode: `#include <stdio.h>\n\nint main(void) {\n    char buf[1024];\n    if (fgets(buf, sizeof(buf), stdin)) {\n        printf("%s", buf);\n    }\n    return 0;\n}\n`,
        available: false
    },
    {
        id: 'cpp',
        label: 'C++ (17/20)',
        monacoLanguage: 'cpp',
        extension: '.cpp',
        runtimeVersion: 'G++ C++20',
        compileCmd: 'g++ -O2 -std=c++20 solution.cpp -o solution',
        runCmd: './solution',
        defaultTimeoutMs: 2000,
        defaultMemoryMb: 128,
        starterCode: `#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    string line;\n    if (getline(cin, line)) cout << line << "\\n";\n    return 0;\n}\n`,
        available: false
    },
    {
        id: 'csharp',
        label: 'C# (.NET)',
        monacoLanguage: 'csharp',
        extension: '.cs',
        runtimeVersion: '.NET 8',
        compileCmd: 'dotnet build',
        runCmd: 'dotnet run --no-build',
        defaultTimeoutMs: 3000,
        defaultMemoryMb: 256,
        starterCode: `using System;\n\nclass Solution {\n    static void Main() {\n        string? line = Console.ReadLine();\n        if (line != null) Console.WriteLine(line);\n    }\n}\n`,
        available: false
    },
    {
        id: 'go',
        label: 'Go',
        monacoLanguage: 'go',
        extension: '.go',
        runtimeVersion: 'Go 1.22',
        compileCmd: 'go build -o solution solution.go',
        runCmd: './solution',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 192,
        starterCode: `package main\n\nimport (\n    "bufio"\n    "fmt"\n    "os"\n)\n\nfunc main() {\n    scanner := bufio.NewScanner(os.Stdin)\n    if scanner.Scan() {\n        fmt.Println(scanner.Text())\n    }\n}\n`,
        available: false
    },
    {
        id: 'rust',
        label: 'Rust',
        monacoLanguage: 'rust',
        extension: '.rs',
        runtimeVersion: 'rustc 1.78+',
        compileCmd: 'rustc -O solution.rs -o solution',
        runCmd: './solution',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 192,
        starterCode: `use std::io::{self, Read};\n\nfn main() {\n    let mut input = String::new();\n    io::stdin().read_to_string(&mut input).unwrap();\n    print!("{}", input);\n}\n`,
        available: false
    },
    {
        id: 'kotlin',
        label: 'Kotlin',
        monacoLanguage: 'kotlin',
        extension: '.kt',
        runtimeVersion: 'kotlinc 1.9+',
        compileCmd: 'kotlinc Solution.kt -include-runtime -d Solution.jar',
        runCmd: 'java -jar Solution.jar',
        defaultTimeoutMs: 3500,
        defaultMemoryMb: 256,
        starterCode: `import java.util.Scanner\n\nfun main() {\n    val sc = Scanner(System.\`in\`)\n    if (sc.hasNextLine()) println(sc.nextLine())\n}\n`,
        available: false
    },
    {
        id: 'php',
        label: 'PHP',
        monacoLanguage: 'php',
        extension: '.php',
        runtimeVersion: 'PHP 8.2+',
        compileCmd: null,
        runCmd: 'php solution.php',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 128,
        starterCode: `<?php\n$input = trim(stream_get_contents(STDIN));\necho $input . PHP_EOL;\n`,
        available: false
    },
    {
        id: 'ruby',
        label: 'Ruby',
        monacoLanguage: 'ruby',
        extension: '.rb',
        runtimeVersion: 'Ruby 3.2+',
        compileCmd: null,
        runCmd: 'ruby solution.rb',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 128,
        starterCode: `input = STDIN.read.strip\nputs input\n`,
        available: false
    },
    {
        id: 'sql',
        label: 'SQL (Isolated SQLite)',
        monacoLanguage: 'sql',
        extension: '.sql',
        runtimeVersion: 'SQLite 3 (Disposable)',
        compileCmd: null,
        runCmd: 'sqlite3 :memory: < solution.sql',
        defaultTimeoutMs: 2000,
        defaultMemoryMb: 128,
        starterCode: `-- Executes strictly against an isolated disposable in-memory SQLite database\nSELECT 1 AS result;\n`,
        available: false
    },
    {
        id: 'bash',
        label: 'Bash',
        monacoLanguage: 'shell',
        extension: '.sh',
        runtimeVersion: 'GNU Bash 5',
        compileCmd: null,
        runCmd: 'bash solution.sh',
        defaultTimeoutMs: 2000,
        defaultMemoryMb: 64,
        starterCode: `#!/usr/bin/env bash\nread -r line\necho "$line"\n`,
        available: false
    },
    {
        id: 'swift',
        label: 'Swift',
        monacoLanguage: 'swift',
        extension: '.swift',
        runtimeVersion: 'Swift 5.9+',
        compileCmd: 'swiftc solution.swift -o solution',
        runCmd: './solution',
        defaultTimeoutMs: 3000,
        defaultMemoryMb: 192,
        starterCode: `if let line = readLine() {\n    print(line)\n}\n`,
        available: false
    },
    {
        id: 'r',
        label: 'R',
        monacoLanguage: 'r',
        extension: '.R',
        runtimeVersion: 'Rscript 4.3+',
        compileCmd: null,
        runCmd: 'Rscript solution.R',
        defaultTimeoutMs: 2500,
        defaultMemoryMb: 192,
        starterCode: `input <- readLines(file("stdin"), warn = FALSE)\ncat(paste(input, collapse = "\\n"))\n`,
        available: false
    }
];

export interface RuntimesResponse {
    sandboxEnabled: boolean;
    runtimes: CodingLanguageSpec[];
}

export async function fetchVerifiedRuntimes(idToken?: string): Promise<RuntimesResponse> {
    try {
        const headers: Record<string, string> = {};
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
        const resp = await fetch(apiUrl('/api/exam/code/runtimes'), { headers });
        if (!resp.ok) {
            return { sandboxEnabled: false, runtimes: CODING_LANGUAGE_REGISTRY };
        }
        const data = await resp.json();
        const serverMap = new Map<string, any>((data.runtimes || []).map((r: any) => [r.id, r]));
        return {
            sandboxEnabled: Boolean(data.sandboxEnabled),
            runtimes: CODING_LANGUAGE_REGISTRY.map(spec => {
                const live = serverMap.get(spec.id);
                return live
                    ? {
                        ...spec,
                        available: Boolean(live.available),
                        runtimeVersion: live.runtimeVersion || spec.runtimeVersion,
                        unavailableReason: live.unavailableReason
                    }
                    : spec;
            })
        };
    } catch {
        return { sandboxEnabled: false, runtimes: CODING_LANGUAGE_REGISTRY };
    }
}

import { describe, expect, it } from "vitest";
import { checkCommand, readCommand } from "./command.js";

const ok = (typed: string, ...accept: string[]) => checkCommand(typed, accept).correct;

describe("commands that are the same", () => {
  it.each<[string, string]>([
    ["  ls   -l  ", "ls -l"],
    ["$ ls -l", "ls -l"],
    ["ls -a -l", "ls -la"],
    ["ls --all -l", "ls -la"],
    ["ls -la ./", "ls -la"],
    ["ls notes/", "ls notes"],
    ["ls notes -l", "ls -l notes"],
    ["cd", "cd ~"],
    ["cd $HOME/notes", "cd ~/notes"],
    ["head -5 a.txt", "head -n 5 a.txt"],
    ["head -n5 a.txt", "head -n 5 a.txt"],
    ["head a.txt --lines=5", "head -n 5 a.txt"],
    ["head --lines 5 a.txt", "head -n 5 a.txt"],
    ["tail -fn 20 a.log", "tail -n 20 -f a.log"],
    ["tail -n +2 a.csv", "tail -n +2 a.csv"],
    ["grep -in error a.log", "grep -n -i 'error' a.log"],
    ['grep "error" a.log', "grep error a.log"],
    ["cat a.log | grep error", "grep error a.log"],
    ["grep error < a.log", "grep error a.log"],
    ["cat a.log | wc -l", "wc -l < a.log"],
    ["sort a.txt|uniq -c|sort -rn", "sort a.txt | uniq -c | sort -nr"],
    ["cut -d, -f2 a.csv", "cut -d ',' -f 2 a.csv"],
    ["cut -f2 -d',' a.csv", "cut -d , -f 2 a.csv"],
    ["echo hi>a.txt", "echo hi > a.txt"],
    ["echo hi 1> a.txt", "echo hi > a.txt"],
    ["make &> out.log", "make > out.log 2>&1"],
    ["make >& out.log", "make > out.log 2>&1"],
    ["rm -r -f old/", "rm -rf old"],
    ["rm -R old", "rm -r old"],
    ["cp -R a b", "cp --recursive a b"],
    ["chmod 0644 a", "chmod 644 a"],
    ["kill -9 42", "kill -KILL 42"],
    ["kill -s SIGKILL 42", "kill -9 42"],
    ["kill -TERM 42", "kill 42"],
    ["sudo apt-get install -y nginx", "sudo apt install nginx -y"],
    ["sudo systemctl restart nginx.service", "sudo systemctl restart nginx"],
    ["journalctl --unit=nginx --since today", "journalctl -u nginx --since=today"],
    ["sudo -u ana ls -a -l", "sudo --user=ana ls -la"],
    ["find -type f -name '*.log'", 'find . -name "*.log" -type f'],
    ["find . -name \\*.log -print", "find . -name '*.log'"],
    ["tar xzf a.tgz", "tar -xzf a.tgz"],
    ["tar -x -z -f a.tgz", "tar --extract --gzip --file=a.tgz"],
    ["tar -xf a.tgz -C out/", "tar -xf a.tgz --directory=out"],
    ["xargs -n1 rm -f", "xargs -n 1 rm -f"],
    ["echo hello   world", 'echo "hello world"'],
    ["today=$( date   +%F )", "today=$(date +%F)"],
    ["ls -l;", "ls -l"],
  ])("%s", (typed, accepted) => expect(ok(typed, accepted)).toBe(true));
});

describe("commands that differ", () => {
  it.each<[string, string]>([
    ["ls", "ls -l"],
    ["ls -lA", "ls -la"],
    ["LS -l", "ls -l"],
    ["cp b a", "cp a b"],
    ["head -n 50 a.txt", "head -n 5 a.txt"],
    ["echo hi > a.txt", "echo hi >> a.txt"],
    ["make > out.log", "make 2> out.log"],
    ["find . -name *.log", "find . -name '*.log'"],
    ["echo '$HOME'", 'echo "$HOME"'],
    ["awk \"{print $1}\" a", "awk '{print $1}' a"],
    ["cd '~'", "cd ~"],
    ["rsync -a src dst", "rsync -a src/ dst"],
    ["sed 's/a/b' f", "sed 's/a/b/' f"],
    ["a && b", "a ; b"],
    ["a | b", "a || b"],
    ["sort a | uniq", "uniq a | sort"],
    ["find . -name a -o -name b", "find . -name b -o -name a"],
    ["rm -rf /", "rm -rf ./x"],
    ["cmd 2>&1 >f", "cmd >f 2>&1"],
  ])("%s is not %s", (typed, accepted) => expect(ok(typed, accepted)).toBe(false));

  it("reads awk and sed programs like the tools do", () => {
    expect(checkCommand("awk -F, '{ print $2 }' a.csv", ["awk -F , '{print $2}' a.csv"]).correct).toBe(true);
    expect(checkCommand("awk '{print $2}' a.csv", ["awk '{print $1}' a.csv"]).correct).toBe(false);
    expect(checkCommand("sed -e 's/a/b/' f", ["sed 's/a/b/' f"]).correct).toBe(true);
    expect(checkCommand("sed -n -e 1,3p f", ["sed -n 1,3p f"]).correct).toBe(true);
  });

  it("takes ~/ and the folder one is in as the same only at home", () => {
    expect(checkCommand("cat ~/notes.txt > /home/noor/b.txt", ["cat notes.txt > b.txt"], true).correct).toBe(true);
    expect(checkCommand("cat notes.txt", ["cat ~/notes.txt"], true).correct).toBe(true);
    expect(checkCommand("cat ~/notes.txt", ["cat notes.txt"]).correct).toBe(false);
    expect(checkCommand("ls ~", ["ls /"], true).correct).toBe(false);
  });

  it("accepts any of the listed ways", () => {
    expect(ok("chmod +x a.sh", "chmod u+x a.sh", "chmod +x a.sh")).toBe(true);
  });
});

describe("what phones do to a command", () => {
  it("reads curly quotes, long dashes and odd spaces as the plain signs", () => {
    expect(ok("grep \u2018a b\u2019 f", "grep 'a b' f")).toBe(true);
    expect(ok("echo \u201Chi\u201D", 'echo "hi"')).toBe(true);
    expect(ok("ls \u2014all", "ls -a")).toBe(true);
    expect(ok("ls \u2013l", "ls -l")).toBe(true);
    expect(ok("ls\u00A0-l", "ls -l")).toBe(true);
  });

  it("explains a capital letter and a missing sudo", () => {
    expect(checkCommand("Ls -l", ["ls -l"])).toMatchObject({ correct: false, hint: expect.stringMatching(/Capital/) });
    expect(checkCommand("apt update", ["sudo apt update"])).toMatchObject({ correct: false, hint: expect.stringMatching(/sudo/) });
    expect(checkCommand("ps", ["ls -l"])).toEqual({ correct: false });
  });
});

describe("text that is not a whole command", () => {
  it.each(["", "   ", "echo 'hi", 'echo "hi', "ls |", "| ls", "ls >", "a &&", "ls \\", "x=$(date"])("says what is missing: %s", (line) => {
    expect(readCommand(line)).toMatchObject({ ok: false, problem: expect.stringMatching(/\w+.*\./) });
  });

  it("never fails on strange input", () => {
    const signs = ["ls", " ", "'", '"', "\\", "$", "(", ")", "|", "&", ";", "<", ">", "-", "--", "=", "2", "*", "~", "é", "\n", "sudo ", "tar ", "find "];
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 20_000; i++) {
      const line = Array.from({ length: 1 + Math.floor(rand() * 9) }, () => signs[Math.floor(rand() * signs.length)]).join("");
      const read = readCommand(line);
      expect(typeof (read.ok ? read.key : read.problem)).toBe("string");
      if (read.ok) expect(checkCommand(line, [line]).correct).toBe(true);
    }
  });
});

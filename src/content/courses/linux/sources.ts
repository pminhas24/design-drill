import { questionsFor } from "../build.js";
import type { Source } from "../types.js";

export const { pick, write, command } = questionsFor("linux");

export const link = (title: string, url: string): Source => ({ title, url });

/** A page of the Linux manual, such as man("ls") or man("fstab", 5). */
export const man = (name: string, section = 1): Source => link(`Linux manual: ${name}(${section})`, `https://man7.org/linux/man-pages/man${section}/${name}.${section}.html`);

/** A page of the manual that comes with Ubuntu 24.04, for programs that the Linux manual does not cover. */
export const ubuntuMan = (name: string, section = 1): Source => link(`Ubuntu manual: ${name}(${section})`, `https://manpages.ubuntu.com/manpages/noble/en/man${section}/${name}.${section}.html`);

/** A chapter of the manual of GNU's basic commands. */
export const coreutils = (title: string, page: string): Source => link(`GNU Coreutils: ${title}`, `https://www.gnu.org/software/coreutils/manual/html_node/${page}.html`);

/** A chapter of the Bash manual. */
export const bash = (title: string, page: string): Source => link(`Bash manual: ${title}`, `https://www.gnu.org/software/bash/manual/html_node/${page}.html`);

/** A page of Ubuntu's documentation for servers, by its path. */
export const ubuntu = (title: string, path: string): Source => link(`Ubuntu Server: ${title}`, `https://documentation.ubuntu.com/server/${path}/`);

/** A page of the manual of OpenSSH. */
export const openssh = (name: string, section = 1): Source => link(`OpenSSH manual: ${name}(${section})`, `https://man.openbsd.org/${name}.${section}`);

# Networking: outline

The fourth course: 10 units with about 50 short lessons. Each unit ends with a quiz of eight questions. The course ends with a final
test and a capstone. Some questions ask for a typed command.
Units 1 to 4 are in the app. The rest follows in pull requests of about three units.

| Unit | Level | Lessons |
|---|---|---|
| 1. From Enter to the page | Beginner | Half a second after Enter; packets inside packets; the devices on the way; fast, slow and lossy; look for yourself |
| 2. Home networks and Wi-Fi | Beginner | The box on the wall; how Wi-Fi shares the air; better coverage; a safe home network; when the Wi-Fi acts up |
| 3. IP addresses and subnets | Beginner | IPv4 addresses; masks and prefixes; working out a subnet; planning subnets; private and special addresses; IPv6 |
| 4. Switching and VLANs | Intermediate | Ethernet and MAC addresses; how a switch learns; ARP and its IPv6 sister; VLANs and trunks; loops and spanning tree |
| 5. Routing | Intermediate | The routing table; static routes and the way back; TTL and ICMP; routes that find themselves; how the internet is joined |
| 6. TCP and UDP | Intermediate | Ports and connections; opening and closing; nothing gets lost; UDP and QUIC; packets that are too big |
| 7. DNS, DHCP and NAT | Intermediate | DNS records; who answers, and for how long; DHCP; NAT; living with IPv4 and IPv6 |
| 8. HTTP and TLS on the wire | Intermediate | A request, line by line; three versions of HTTP; what TLS shows and hides; certificates that fail; proxies and load balancers |
| 9. Firewalls, VPNs and cloud networks | Advanced | How a firewall decides; zones and rules; VPNs; connecting two offices; a network in the cloud; doors in the cloud |
| 10. Monitoring and troubleshooting | Advanced | What to watch; a method for network faults; reading a packet capture; slow, but not broken; changes without tears |
| Final test | | New questions from all units |
| Capstone | | Design and repair the network of a small company with two offices |

What other courses explain already is linked at the end of a lesson, under **In other courses**, and not repeated.

## Labs (planned)

Wi-Fi at home; planning subnets; ports and VLANs; a routing table to repair; reading a packet capture; moving a site in DNS; an address
mix-up; a broken padlock; a cloud network; and a site that won't load. Everything is worked out in the browser.

## How facts and numbers are checked

Each lesson links its sources, mostly the RFCs. Every address, mask and number of hosts in the questions is worked out by
`src/content/courses/networks/subnets.test.ts`.

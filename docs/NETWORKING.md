# Networking: outline

The fourth course: 10 units with about 50 short lessons. Each unit ends with a quiz of eight questions. The course ends with a final
test and a capstone. Some questions ask for a typed command.
The course is complete: ten units, 52 lessons, 281 questions, ten labs, a final test and a capstone.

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

## Labs

Ten labs, all worked out in the browser. Nothing is sent over a real network.

| Lab | Unit | Task |
| --- | --- | --- |
| Better Wi-Fi for a flat | 2 | Choose the place, the channel and the encryption |
| Cut up a network | 3 | Plan four subnets in one range |
| One switch, four networks | 4 | Set each port to a VLAN or a trunk |
| Three sites and a wrong turn | 5 | Repair the routing tables of three routers |
| The order that never arrives | 6 | Read a packet capture, and find the cause |
| Move a website without a gap | 7 | Put the steps of a DNS change in order |
| Who is handing out addresses? | 7 | Find a second DHCP server |
| The broken padlock | 8 | Set up a certificate that works and stays valid |
| A shop in the cloud | 9 | Set routes and security groups |
| The site that won't load | 10 | Repair five faults, from the bottom to the top |

## How facts and numbers are checked

Each lesson links its sources, mostly the RFCs. Every address, mask and number of hosts in the questions is worked out by
`src/content/courses/networks/subnets.test.ts`. For the labs, `labs/labs.test.ts` tries the settings and compares
the goals with what the list below each lab shows.

"""In địa chỉ IP trong mạng nội bộ."""
import ipaddress
import re
import shutil
import socket
import subprocess

LAN = [ipaddress.ip_network(n) for n in ("192.168.0.0/16", "10.0.0.0/8", "172.16.0.0/12")]
found = []
for probe in ("192.168.255.255", "10.255.255.255", "172.31.255.255", "8.8.8.8"):
    try:  # hỏi hệ điều hành dùng địa chỉ nào để đi tới đích (không gửi dữ liệu)
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect((probe, 9))
            found.append(s.getsockname()[0])
    except OSError:
        pass
try:
    found += socket.gethostbyname_ex(socket.gethostname())[2]
except OSError:
    pass

if shutil.which("ifconfig"):  # macOS: hai cách trên có thể bỏ sót card mạng
    output = subprocess.run(["ifconfig"], capture_output=True, text=True).stdout
    found += re.findall(r"inet (\d+\.\d+\.\d+\.\d+)", output)

ips = [ip for ip in dict.fromkeys(found) if not ip.startswith(("127.", "169.254.", "0."))]
lan = [ip for ip in ips if any(ipaddress.ip_address(ip) in n for n in LAN)]
for ip in lan:
    print(f"http://{ip}:8000")
if not lan:
    print("Không tìm thấy địa chỉ mạng nội bộ. Kiểm tra mạng (Windows: ipconfig, macOS: ifconfig).")
    for ip in ips:
        print(f"Địa chỉ khác, có thể là VPN: http://{ip}:8000")

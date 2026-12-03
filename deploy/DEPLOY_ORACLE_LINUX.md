# OCI Oracle Linux 운영 배포 가이드 (Docker 미사용 · 실행환경 분리)

시스템 기본 Node.js나 다른 프로젝트의 npm 환경에 전혀 영향을 주지 않고, `s-defence` 전용 Node 22 런타임 + 단일 포트 + `systemd` + 공용 Nginx로 운영하는 절차입니다.

---

## 1. 전용 Node 22 설치 (시스템 Node와 분리)

```bash
# 1) 프로젝트 클론 (예: /opt/s-defence)
sudo mkdir -p /opt/s-defence
sudo chown -R $USER:$USER /opt/s-defence
git clone https://github.com/ommokazza/s-defence.git /opt/s-defence
cd /opt/s-defence

# 2) /opt/s-defence-node 에 Node 22 LTS 독립 설치 (x86_64 / ARM64 자동 감지)
chmod +x deploy/install-node22.sh
./deploy/install-node22.sh
```

> 다른 프로젝트가 시스템 `/usr/bin/node`(예: Node 16/18/20)를 쓰더라도 전혀 건드리지 않습니다.

---

## 2. 의존성 설치 및 빌드 (독립 Node 환경 사용)

```bash
cd /opt/s-defence
PATH="/opt/s-defence-node/bin:$PATH" npm ci
PATH="/opt/s-defence-node/bin:$PATH" npm run build
```

---

## 3. systemd 서비스 등록 및 실행

```bash
sudo cp /opt/s-defence/deploy/s-defence.service.example /etc/systemd/system/s-defence.service
# 필요 시 User, PORT(기본 3001), DATA_DIR 수정
sudo vi /etc/systemd/system/s-defence.service

sudo systemctl daemon-reload
sudo systemctl enable --now s-defence
sudo systemctl status s-defence
```

동작 확인:
```bash
curl http://127.0.0.1:3001/health
# {"ok":true} 가 나오면 정상입니다.
```

---

## 4. 공용 Nginx 연결 및 Oracle Linux SELinux 설정

```bash
sudo cp /opt/s-defence/deploy/nginx.s-defence.conf.example /etc/nginx/conf.d/s-defence.conf
# server_name(도메인)과 포트(3001 등)를 환경에 맞게 수정
sudo vi /etc/nginx/conf.d/s-defence.conf

# Oracle Linux 필수: Nginx가 127.0.0.1 포트로 proxy_pass 할 수 있도록 SELinux 허용
sudo setsebool -P httpd_can_network_connect 1

sudo nginx -t && sudo systemctl reload nginx
```

> **참고**: OCI 콘솔의 **Security List / NSG** 및 Oracle Linux `firewalld`에서는 공용 Nginx용 `80`, `443` 포트만 열면 되고, 게임 서버 포트(`3001`)는 외부에 열 필요가 없습니다.

---

## 5. 추후 코드 업데이트(재배포) 방법

```bash
cd /opt/s-defence
git pull origin main
PATH="/opt/s-defence-node/bin:$PATH" npm ci
PATH="/opt/s-defence-node/bin:$PATH" npm run build
sudo systemctl restart s-defence
```

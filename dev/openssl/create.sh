#!/bin/sh

cnf_dir='/mnt/openssl/'
certs_dir='/etc/ssl/certs/'
openssl req -config ${cnf_dir}zyndropCA.cnf -new -x509 -days 1 -keyout ${certs_dir}zyndropCA.key -out ${certs_dir}zyndropCA.crt
openssl req -config ${cnf_dir}zyndropCert.cnf -new -out /tmp/zyndrop-dev.csr -keyout ${certs_dir}zyndrop-dev.key
openssl x509 -req -in /tmp/zyndrop-dev.csr -CA ${certs_dir}zyndropCA.crt -CAkey ${certs_dir}zyndropCA.key -CAcreateserial -extensions req_ext -extfile ${cnf_dir}zyndropCert.cnf -sha512 -days 1 -out ${certs_dir}zyndrop-dev.crt

exec "$@"

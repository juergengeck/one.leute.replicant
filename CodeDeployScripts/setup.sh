# Stop the service
#sudo systemctl stop refinio-leute-replicant.service

# Update the source
cd /home/ubuntu
aws s3 cp s3://refinio-artefacts/one.leute.replicant-dev.tar.gz ./
tar -xzf one.leute.replicant-dev.tar.gz

# Start the service
#sudo systemctl start refinio-leute-replicant.service

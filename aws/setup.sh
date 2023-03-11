HOME=/home/ubuntu

LEUTE_SERVICE=refinio-leute-replicant.service
LEUTE_DIR=one.leute.replicant
LEUTE_ARCHIVE=one.leute.replicant-dev.tar.gz

GLUE_SERVICE=refinio-glue-replicant.service
GLUE_DIR=one.glue.replicant

# Stop the service
sudo systemctl stop $LEUTE_SERVICE
sudo systemctl stop $GLUE_SERVICE

# Unmount filer
sudo umount $HOME/$LEUTE_DIR/mnt 

# Update the source
cd $HOME
aws s3 cp s3://refinio-artefacts/$LEUTE_ARCHIVE ./
tar -xf $LEUTE_ARCHIVE
mkdir -p $GLUE_DIR && tar -xf $LEUTE_ARCHIVE -C $GLUE_DIR --strip-components=1

# Start the service
sudo systemctl start $LEUTE_SERVICE
sudo systemctl start $GLUE_SERVICE

HOME=/home/ubuntu

LEUTE_SERVICE=refinio-leute-replicant.service
LEUTE_DIR=one.leute.replicant
LEUTE_ARCHIVE=one.leute.replicant-dev.tar.gz

GLUE_SERVICE=refinio-glue-replicant.service
GLUE_DIR=one.glue.replicant

# Stop the service
sudo systemctl stop $LEUTE_SERVICE
sudo systemctl stop $GLUE_SERVICE

# Update the files
cd $HOME
aws s3 cp s3://refinio-artefacts/$LEUTE_ARCHIVE ./
tar -xf $LEUTE_ARCHIVE
cp $LEUTE_DIR/configs/leute.json $LEUTE_DIR/config.json

mkdir -p $GLUE_DIR && tar -xf $LEUTE_ARCHIVE -C $GLUE_DIR --strip-components=1
cp $GLUE_DIR/configs/glue.json $GLUE_DIR/config.json

# Start the service
# sudo systemctl start $LEUTE_SERVICE
# sudo systemctl start $GLUE_SERVICE

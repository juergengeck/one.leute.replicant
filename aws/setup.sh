HOME=/home/ubuntu

DIR_SUFFIX=".$DEPLOYMENT_GROUP_NAME"
if [ "$DEPLOYMENT_GROUP_NAME" == "dev" ]; then
    DIR_SUFFIX=""
fi

ARCHIVE=one.leute.replicant-$DEPLOYMENT_GROUP_NAME.tar.gz

LEUTE_SERVICE=refinio-leute-replicant.service
LEUTE_DIR=one.leute.replicant$DIR_SUFFIX

GLUE_SERVICE=refinio-glue-replicant.service
GLUE_DIR=one.glue.replicant$DIR_SUFFIX

# Stop the service
sudo systemctl stop $LEUTE_SERVICE
sudo systemctl stop $GLUE_SERVICE

# Update the files
cd $HOME
aws s3 cp s3://refinio-artefacts/$ARCHIVE ./

mkdir -p $LEUTE_DIR && tar -xf $ARCHIVE -C $LEUTE_DIR --strip-components=1
cp $LEUTE_DIR/configs/leute.json $LEUTE_DIR/config.json

mkdir -p $GLUE_DIR && tar -xf $ARCHIVE -C $GLUE_DIR --strip-components=1
cp $GLUE_DIR/configs/glue.json $GLUE_DIR/config.json

# Start the service
sudo systemctl start $LEUTE_SERVICE
sudo systemctl start $GLUE_SERVICE

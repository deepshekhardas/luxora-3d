# On-device room segmentation

DeepLab MobileNet V2 trained on ADE20K, quantized to one byte by TensorFlow. Distributed with the Apache 2.0 license in this directory. Model files sourced from the [TensorFlow Hub distribution](https://tfhub.dev/tensorflow/tfjs-model/deeplab/ade20k/1/quantized/1/1). The original group1-shard1of1 is stored as weights.bin. The app reads the unchanged graph in memory.

The model outputs semantic regions. LUXORA uses class 4 (floor), 29 (rug) and 1 (wall) from the [TensorFlow.js ADE20K labels](https://github.com/tensorflow/tfjs-models/blob/master/deeplab/src/config.ts). The sample room uses a cached prediction from the same network. Custom rooms run the model inside a worker on the visitor's device.

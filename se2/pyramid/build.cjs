require('node:child_process').execFileSync(process.env.PYTHON || 'python3', [__dirname+'/prepare_reader.py'], {stdio:'inherit'})
